import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconInfoCircle,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconSparkles,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCEPTED_IMAGE_EXTENSIONS,
  ACCEPTED_IMAGE_MIMES,
  auditBannerSpecs,
  BANNER_HEIGHT,
  BANNER_MAX_BYTES_DECIMAL,
  BANNER_WIDTH,
  BANNER_ZONES,
  BG_COLOR_SWATCHES,
  buildExportFilename,
  clamp,
  computeCrosshairGeometry,
  computeFramedDrawRect,
  computeTextBoxLayout,
  computeZoneCropRect,
  DEFAULT_FRAMING,
  DEFAULT_GUIDES,
  DEFAULT_JPEG_QUALITY,
  MAX_OVERLAY_TAGLINE_LENGTH,
  MAX_OVERLAY_TITLE_LENGTH,
  MAX_PAN,
  MAX_TEXT_SCALE,
  MAX_ZOOM,
  MIN_JPEG_QUALITY,
  MIN_PAN,
  MIN_TEXT_SCALE,
  MIN_ZOOM,
  PREVIEW_CANVAS_HEIGHT,
  PREVIEW_CANVAS_WIDTH,
  sanitizeHexColor,
  TEXT_COLOR_SWATCHES,
  validateBannerFile,
  ZONE_ORDER,
  type BannerFraming,
  type BannerTextOverlay,
  type ComplianceStatus,
  type ExportFormat,
  type FitMode,
  type GuideToggles,
  type TextAlignMode,
  type ZoneKey,
} from './bannerSpecs';

type BannerAsset = {
  name: string;
  width: number;
  height: number;
  sizeBytes: number;
  source: HTMLCanvasElement | HTMLImageElement;
  objectUrl: string | null;
  isSample: boolean;
};

type StatusMessage = {
  kind: 'idle' | 'ok' | 'error';
  text: string;
};

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  startPanX: number;
  startPanY: number;
};

const LTR_NUM: CSSProperties = {
  direction: 'ltr',
  unicodeBidi: 'isolate',
  fontVariantNumeric: 'tabular-nums',
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function createSampleArtworkCanvas(): HTMLCanvasElement {
  const w = BANNER_WIDTH;
  const h = BANNER_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Deep obsidian-to-midnight indigo backdrop
  const sky = ctx.createLinearGradient(0, 0, w, h);
  sky.addColorStop(0, '#050814');
  sky.addColorStop(0.32, '#0B132B');
  sky.addColorStop(0.62, '#111C38');
  sky.addColorStop(1, '#070B18');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal atmospheric band illuminating the 423px safe strip
  const bandGlow = ctx.createLinearGradient(0, h * 0.25, 0, h * 0.78);
  bandGlow.addColorStop(0, 'rgba(34, 211, 238, 0)');
  bandGlow.addColorStop(0.45, 'rgba(56, 189, 248, 0.14)');
  bandGlow.addColorStop(0.55, 'rgba(251, 191, 36, 0.12)');
  bandGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = bandGlow;
  ctx.fillRect(0, h * 0.2, w, h * 0.65);

  // Dual cinematic radial nebula blooms (left cyan, right warm amber/coral)
  const leftGlow = ctx.createRadialGradient(w * 0.22, h * 0.5, 40, w * 0.22, h * 0.5, 920);
  leftGlow.addColorStop(0, 'rgba(34, 211, 238, 0.34)');
  leftGlow.addColorStop(0.45, 'rgba(59, 130, 246, 0.16)');
  leftGlow.addColorStop(1, 'rgba(5, 8, 20, 0)');
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 0, w, h);

  const rightGlow = ctx.createRadialGradient(w * 0.78, h * 0.48, 40, w * 0.78, h * 0.48, 920);
  rightGlow.addColorStop(0, 'rgba(251, 146, 60, 0.32)');
  rightGlow.addColorStop(0.45, 'rgba(244, 63, 94, 0.14)');
  rightGlow.addColorStop(1, 'rgba(5, 8, 20, 0)');
  ctx.fillStyle = rightGlow;
  ctx.fillRect(0, 0, w, h);

  const centerCore = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, 620);
  centerCore.addColorStop(0, 'rgba(148, 163, 184, 0.2)');
  centerCore.addColorStop(0.5, 'rgba(99, 102, 241, 0.08)');
  centerCore.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = centerCore;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural starfield across the TV region
  for (let i = 0; i < 140; i++) {
    const sx = ((i * 263 + 97) % w);
    const sy = ((i * 179 + 53) % h);
    const r = (i % 5 === 0 ? 2.8 : i % 3 === 0 ? 2 : 1.3);
    const alpha = 0.16 + ((i * 19) % 55) / 100;
    ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Perspective floor & ceiling grid lines extending beyond the safe zone (TV & Desktop richness)
  const horizonY = h * 0.5;
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 2;

  const numRays = 20;
  for (let i = -numRays; i <= numRays; i++) {
    const spread = i * 185;
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * 28, horizonY + 14);
    ctx.lineTo(w / 2 + spread, h + 40);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w / 2 + i * 28, horizonY - 14);
    ctx.lineTo(w / 2 + spread, -40);
    ctx.stroke();
  }

  // Horizontal receding depth lines
  const depthSteps: number[] = [0.06, 0.13, 0.22, 0.34, 0.5, 0.72, 1];
  for (const t of depthSteps) {
    const offset = t * (h * 0.52);
    ctx.strokeStyle = `rgba(125, 211, 252, ${(0.06 + (1 - t) * 0.18).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + offset);
    ctx.lineTo(w, horizonY + offset);
    ctx.moveTo(0, horizonY - offset);
    ctx.lineTo(w, horizonY - offset);
    ctx.stroke();
  }
  ctx.restore();

  // Concentric precision orbit rings framing the center focal zone
  ctx.save();
  ctx.translate(w / 2, h / 2);
  const ringRadii: number[] = [250, 390, 560, 780];
  ringRadii.forEach((radius, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(103, 232, 249, 0.16)' : 'rgba(253, 186, 116, 0.14)';
    ctx.lineWidth = idx === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Flanking geometric accent bars visible on tablet & desktop expansions
  const drawSidePrism = (dir: -1 | 1) => {
    const baseX = dir * 820;
    ctx.fillStyle = dir < 0 ? 'rgba(34, 211, 238, 0.22)' : 'rgba(251, 191, 36, 0.22)';
    for (let i = 0; i < 4; i++) {
      const barW = 18;
      const barH = 260 - i * 48;
      const bx = baseX + dir * (i * 42) - barW / 2;
      drawRoundedRect(ctx, bx, -barH / 2, barW, barH, 9);
      ctx.fill();
    }
  };
  drawSidePrism(-1);
  drawSidePrism(1);
  ctx.restore();

  // Luminous horizon line slicing smoothly across the full 2560px desktop width
  const lineGrad = ctx.createLinearGradient(0, horizonY, w, horizonY);
  lineGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
  lineGrad.addColorStop(0.22, 'rgba(34, 211, 238, 0.55)');
  lineGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.65)');
  lineGrad.addColorStop(0.78, 'rgba(251, 191, 36, 0.55)');
  lineGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(0, horizonY - 2, w, 4);

  // Subtle corner vignette so the center safe zone commands visual focus
  const vignette = ctx.createRadialGradient(w / 2, h / 2, 420, w / 2, h / 2, 1600);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(0.65, 'rgba(4, 7, 16, 0.35)');
  vignette.addColorStop(1, 'rgba(2, 4, 12, 0.82)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  // Crisp subtle center accent diamond frame (pure geometry, zero text)
  const safe = BANNER_ZONES.mobile.rect;
  const accentGrad = ctx.createLinearGradient(safe.x, safe.y, safe.x + safe.w, safe.y + safe.h);
  accentGrad.addColorStop(0, 'rgba(34, 211, 238, 0.4)');
  accentGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.3)');
  accentGrad.addColorStop(1, 'rgba(251, 191, 36, 0.4)');
  ctx.strokeStyle = accentGrad;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, safe.x + 28, safe.y + 28, safe.w - 56, safe.h - 56, 26);
  ctx.stroke();

  return canvas;
}

function renderCleanBanner(
  ctx: CanvasRenderingContext2D,
  targetW: number,
  targetH: number,
  asset: BannerAsset,
  framing: BannerFraming,
  overlay: BannerTextOverlay,
): void {
  ctx.save();
  ctx.clearRect(0, 0, targetW, targetH);

  // Background fill for contain mode or transparent PNGs
  ctx.fillStyle = sanitizeHexColor(framing.bgColor, DEFAULT_FRAMING.bgColor);
  ctx.fillRect(0, 0, targetW, targetH);

  // Framed artwork
  const drawRect = computeFramedDrawRect(
    asset.width,
    asset.height,
    targetW,
    targetH,
    framing,
  );
  if (drawRect.dw > 0 && drawRect.dh > 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.source, drawRect.dx, drawRect.dy, drawRect.dw, drawRect.dh);
  }

  // Optional crisp Channel Title & Tagline rendered strictly inside the 1546x423 safe box
  const titleText = overlay.title.trim();
  const taglineText = overlay.tagline.trim();
  if (overlay.enabled && (titleText || taglineText)) {
    const layout = computeTextBoxLayout(overlay, targetW, targetH);
    const { safeRect, anchorX, centerY, titleFontPx, taglineFontPx, maxTextWidth, gapPx } = layout;

    ctx.save();
    // Clip strictly to the 1546x423 safe rectangle so text never spills outside
    ctx.beginPath();
    ctx.rect(safeRect.x, safeRect.y, safeRect.w, safeRect.h);
    ctx.clip();

    if (overlay.backdrop) {
      const scrim = ctx.createRadialGradient(
        safeRect.x + safeRect.w / 2,
        safeRect.y + safeRect.h / 2,
        safeRect.h * 0.15,
        safeRect.x + safeRect.w / 2,
        safeRect.y + safeRect.h / 2,
        safeRect.w * 0.6,
      );
      scrim.addColorStop(0, 'rgba(6, 10, 22, 0.72)');
      scrim.addColorStop(0.6, 'rgba(6, 10, 22, 0.45)');
      scrim.addColorStop(1, 'rgba(6, 10, 22, 0.12)');
      ctx.fillStyle = scrim;
      ctx.fillRect(safeRect.x, safeRect.y, safeRect.w, safeRect.h);

      // Subtle pill plate behind typography
      const plateW = safeRect.w * 0.88;
      const plateH = safeRect.h * 0.72;
      const plateX = safeRect.x + (safeRect.w - plateW) / 2;
      const plateY = safeRect.y + (safeRect.h - plateH) / 2;
      ctx.fillStyle = 'rgba(7, 11, 24, 0.46)';
      drawRoundedRect(ctx, plateX, plateY, plateW, plateH, safeRect.h * 0.08);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = Math.max(1, targetW / 1280);
      ctx.stroke();
    }

    ctx.textAlign = layout.textAlign;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = sanitizeHexColor(overlay.color, '#FFFFFF');
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = Math.max(6, targetW * 0.008);
    ctx.shadowOffsetY = Math.max(2, targetH * 0.003);

    const hasBoth = Boolean(titleText && taglineText);
    const titleY = hasBoth ? centerY - (taglineFontPx + gapPx) * 0.45 : centerY;
    const taglineY = hasBoth ? centerY + (titleFontPx + gapPx) * 0.48 : centerY;

    if (titleText) {
      ctx.font = `800 ${titleFontPx}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillText(titleText, anchorX, titleY, maxTextWidth);
    }

    if (taglineText) {
      ctx.shadowBlur = Math.max(3, targetW * 0.004);
      ctx.globalAlpha = 0.9;
      ctx.font = `600 ${taglineFontPx}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillText(taglineText, anchorX, taglineY, maxTextWidth);
    }

    ctx.restore();
  }

  ctx.restore();
}

function drawSafeAreaGuides(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  guides: GuideToggles,
  zoneLabels: Record<ZoneKey, string>,
): void {
  const sx = w / BANNER_WIDTH;
  const sy = h / BANNER_HEIGHT;
  const lw = Math.max(1.5, w / 640);
  const fontSize = Math.max(10, Math.round(w * 0.0115));

  // Optional dim mask outside the mobile 1546x423 safe box
  if (guides.dimOutside && guides.mobile) {
    const m = BANNER_ZONES.mobile.rect;
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(m.x * sx, m.y * sy, m.w * sx, m.h * sy);
    ctx.fill('evenodd');
    ctx.restore();
  }

  const drawLabelChip = (
    text: string,
    x: number,
    y: number,
    color: string,
    align: 'left' | 'center' | 'right' = 'left',
  ) => {
    ctx.save();
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
    const metrics = ctx.measureText(text);
    const padX = Math.max(6, fontSize * 0.55);
    const chipW = metrics.width + padX * 2;
    const chipH = fontSize + Math.max(6, fontSize * 0.45);
    const rawX = align === 'right' ? x - chipW : align === 'center' ? x - chipW / 2 : x;
    const chipX = clamp(rawX, 4, Math.max(4, w - chipW - 4));
    const chipY = clamp(y, 4, Math.max(4, h - chipH - 4));
    ctx.fillStyle = 'rgba(9, 13, 24, 0.86)';
    drawRoundedRect(ctx, chipX, chipY, chipW, chipH, 5);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, lw * 0.65);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, chipX + padX, chipY + chipH / 2 + 0.5);
    ctx.restore();
  };

  // TV (Full Canvas)
  if (guides.tv) {
    const spec = BANNER_ZONES.tv;
    ctx.save();
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = lw * 1.1;
    ctx.setLineDash([10, 7]);
    ctx.strokeRect(lw, lw, w - lw * 2, h - lw * 2);
    ctx.restore();
    drawLabelChip(`${zoneLabels.tv} · 2560×1440`, 10, 10, spec.color, 'left');
  }

  // Desktop Max (2560x423)
  if (guides.desktop) {
    const spec = BANNER_ZONES.desktop;
    const rx = spec.rect.x * sx;
    const ry = spec.rect.y * sy;
    const rw = spec.rect.w * sx;
    const rh = spec.rect.h * sy;
    ctx.save();
    ctx.fillStyle = `rgba(34, 211, 238, ${spec.fillAlpha})`;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = lw;
    ctx.setLineDash([9, 6]);
    ctx.strokeRect(rx + lw / 2, ry, rw - lw, rh);
    ctx.restore();
    drawLabelChip(`${zoneLabels.desktop} · 2560×423`, 10, ry - fontSize - 18, spec.color, 'left');
  }

  // Tablet View (1855x423)
  if (guides.tablet) {
    const spec = BANNER_ZONES.tablet;
    const rx = spec.rect.x * sx;
    const ry = spec.rect.y * sy;
    const rw = spec.rect.w * sx;
    const rh = spec.rect.h * sy;
    ctx.save();
    ctx.fillStyle = `rgba(251, 191, 36, ${spec.fillAlpha})`;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = lw * 1.05;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();
    drawLabelChip(
      `${zoneLabels.tablet} · 1855×423`,
      rx + rw,
      ry - fontSize - 18,
      spec.color,
      'right',
    );
  }

  // Mobile Safe Area (1546x423)
  if (guides.mobile) {
    const spec = BANNER_ZONES.mobile;
    const rx = spec.rect.x * sx;
    const ry = spec.rect.y * sy;
    const rw = spec.rect.w * sx;
    const rh = spec.rect.h * sy;
    ctx.save();
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = lw * 1.35;
    ctx.setLineDash([12, 6]);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();
    drawLabelChip(
      `${zoneLabels.mobile} · 1546×423`,
      rx + rw / 2,
      ry + rh + 10,
      spec.color,
      'center',
    );
  }

  // Center crosshair
  if (guides.crosshair) {
    const ch = computeCrosshairGeometry(w, h);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = Math.max(1, lw * 0.65);
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(ch.centerX, 0);
    ctx.lineTo(ch.centerX, h);
    ctx.moveTo(0, ch.centerY);
    ctx.lineTo(w, ch.centerY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#34D399';
    ctx.beginPath();
    ctx.arc(ch.centerX, ch.centerY, Math.max(3, lw * 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function statusBadgeColors(status: ComplianceStatus): {
  bg: string;
  fg: string;
  border: string;
} {
  if (status === 'pass') {
    return {
      bg: 'rgba(16, 185, 129, 0.14)',
      fg: '#059669',
      border: 'rgba(16, 185, 129, 0.4)',
    };
  }
  if (status === 'warn') {
    return {
      bg: 'rgba(245, 158, 11, 0.14)',
      fg: '#B45309',
      border: 'rgba(245, 158, 11, 0.45)',
    };
  }
  return {
    bg: 'rgba(239, 68, 68, 0.14)',
    fg: '#DC2626',
    border: 'rgba(239, 68, 68, 0.45)',
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;

  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cleanPreviewRef = useRef<HTMLCanvasElement | null>(null);
  const phoneCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tabletCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const desktopCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tvCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const estimateTicketRef = useRef(0);

  const [asset, setAsset] = useState<BannerAsset | null>(null);
  const [framing, setFraming] = useState<BannerFraming>(DEFAULT_FRAMING);
  const [guides, setGuides] = useState<GuideToggles>(DEFAULT_GUIDES);
  const [overlay, setOverlay] = useState<BannerTextOverlay>({
    enabled: true,
    title: ui.defaultOverlayTitle,
    tagline: ui.defaultOverlayTagline,
    color: '#FFFFFF',
    scalePct: 100,
    align: 'center',
    backdrop: true,
  });

  const [exportFormat, setExportFormat] = useState<ExportFormat>('jpeg');
  const [jpegQuality, setJpegQuality] = useState<number>(DEFAULT_JPEG_QUALITY);
  const [estimatedBytes, setEstimatedBytes] = useState<number | null>(null);
  const [estimating, setEstimating] = useState(false);

  const [isDragOver, setIsDragOver] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [exportStatus, setExportStatus] = useState<StatusMessage>({ kind: 'idle', text: '' });

  const zoneLabels = useMemo<Record<ZoneKey, string>>(
    () => ({
      tv: ui.zoneTv,
      desktop: ui.zoneDesktop,
      tablet: ui.zoneTablet,
      mobile: ui.zoneMobile,
    }),
    [ui.zoneTv, ui.zoneDesktop, ui.zoneTablet, ui.zoneMobile],
  );

  // Build and load the crisp 2560x1440 sample channel art canvas on mount
  useEffect(() => {
    const sampleCanvas = createSampleArtworkCanvas();
    sampleCanvasRef.current = sampleCanvas;
    setAsset({
      name: 'youtube-banner-sample.png',
      width: BANNER_WIDTH,
      height: BANNER_HEIGHT,
      sizeBytes: 0,
      source: sampleCanvas,
      objectUrl: null,
      isSample: true,
    });
  }, []);

  // Revoke object URL on unmount or asset change
  const assetUrlRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = assetUrlRef.current;
    const next = asset?.objectUrl ?? null;
    if (prev && prev !== next) {
      URL.revokeObjectURL(prev);
    }
    assetUrlRef.current = next;
  }, [asset]);

  useEffect(() => {
    return () => {
      if (assetUrlRef.current) {
        URL.revokeObjectURL(assetUrlRef.current);
      }
    };
  }, []);

  const drawStageAndMockups = useCallback(() => {
    if (!asset) return;

    // 1. Render clean composite preview buffer (zero guides)
    let cleanCanvas = cleanPreviewRef.current;
    if (!cleanCanvas) {
      cleanCanvas = document.createElement('canvas');
      cleanCanvas.width = PREVIEW_CANVAS_WIDTH;
      cleanCanvas.height = PREVIEW_CANVAS_HEIGHT;
      cleanPreviewRef.current = cleanCanvas;
    }
    const cleanCtx = cleanCanvas.getContext('2d');
    if (cleanCtx) {
      renderCleanBanner(
        cleanCtx,
        PREVIEW_CANVAS_WIDTH,
        PREVIEW_CANVAS_HEIGHT,
        asset,
        framing,
        overlay,
      );
    }

    const clean = cleanCanvas;

    // 2. Render interactive stage canvas = clean composite + optional guides
    const stage = stageCanvasRef.current;
    if (stage) {
      const sctx = stage.getContext('2d');
      if (sctx) {
        sctx.clearRect(0, 0, stage.width, stage.height);
        sctx.drawImage(clean, 0, 0, stage.width, stage.height);
        drawSafeAreaGuides(sctx, stage.width, stage.height, guides, zoneLabels);
      }
    }

    // 3. Blit exact device crops into the 4 live mockup canvases (zero guides!)
    const sx = PREVIEW_CANVAS_WIDTH / BANNER_WIDTH;
    const sy = PREVIEW_CANVAS_HEIGHT / BANNER_HEIGHT;
    const blitZone = (target: HTMLCanvasElement | null, zone: ZoneKey) => {
      if (!target) return;
      const ctx = target.getContext('2d');
      if (!ctx) return;
      const crop = computeZoneCropRect(zone);
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        clean,
        crop.x * sx,
        crop.y * sy,
        crop.w * sx,
        crop.h * sy,
        0,
        0,
        target.width,
        target.height,
      );
    };

    blitZone(phoneCanvasRef.current, 'mobile');
    blitZone(tabletCanvasRef.current, 'tablet');
    blitZone(desktopCanvasRef.current, 'desktop');
    blitZone(tvCanvasRef.current, 'tv');
  }, [asset, framing, overlay, guides, zoneLabels]);

  useEffect(() => {
    drawStageAndMockups();
  }, [drawStageAndMockups]);

  // Estimate exact 2560x1440 exported byte size using offscreen canvas toBlob()
  useEffect(() => {
    if (!asset) return;
    const ticket = estimateTicketRef.current + 1;
    estimateTicketRef.current = ticket;
    setEstimating(true);

    const timer = window.setTimeout(() => {
      const outCanvas = document.createElement('canvas');
      outCanvas.width = BANNER_WIDTH;
      outCanvas.height = BANNER_HEIGHT;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) {
        if (estimateTicketRef.current === ticket) setEstimating(false);
        return;
      }
      renderCleanBanner(ctx, BANNER_WIDTH, BANNER_HEIGHT, asset, framing, overlay);
      const mime = exportFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
      const qualityArg = exportFormat === 'jpeg' ? jpegQuality : undefined;
      outCanvas.toBlob(
        (blob) => {
          if (estimateTicketRef.current !== ticket) return;
          setEstimatedBytes(blob ? blob.size : null);
          setEstimating(false);
        },
        mime,
        qualityArg,
      );
    }, 240);

    return () => {
      window.clearTimeout(timer);
    };
  }, [asset, framing, overlay, exportFormat, jpegQuality]);

  const loadSampleArtwork = useCallback(() => {
    const sampleCanvas = sampleCanvasRef.current ?? createSampleArtworkCanvas();
    sampleCanvasRef.current = sampleCanvas;
    setErrorMsg('');
    setExportStatus({ kind: 'idle', text: '' });
    setAsset({
      name: 'youtube-banner-sample.png',
      width: BANNER_WIDTH,
      height: BANNER_HEIGHT,
      sizeBytes: 0,
      source: sampleCanvas,
      objectUrl: null,
      isSample: true,
    });
    setFraming(DEFAULT_FRAMING);
  }, []);

  const handleImageFile = useCallback(
    (file: File) => {
      const check = validateBannerFile({
        name: file.name,
        type: file.type,
        size: file.size,
      });
      if (!check.ok) {
        const msg =
          check.error === 'empty'
            ? ui.errorEmpty
            : check.error === 'tooLarge'
              ? ui.errorTooLarge
              : ui.errorUnsupported;
        setErrorMsg(msg);
        return;
      }

      setErrorMsg('');
      setExportStatus({ kind: 'idle', text: '' });
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        setAsset({
          name: file.name,
          width: img.naturalWidth,
          height: img.naturalHeight,
          sizeBytes: file.size,
          source: img,
          objectUrl,
          isSample: false,
        });
        setFraming(DEFAULT_FRAMING);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setErrorMsg(ui.errorDecode);
      };
      img.src = objectUrl;
    },
    [ui.errorEmpty, ui.errorTooLarge, ui.errorUnsupported, ui.errorDecode],
  );

  const onDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleImageFile(file);
    },
    [handleImageFile],
  );

  // Direct canvas pointer drag to pan X/Y smoothly
  const onStagePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLCanvasElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startPanX: framing.panX,
        startPanY: framing.panY,
      };
      setIsPanning(true);
    },
    [framing.panX, framing.panY],
  );

  const onStagePointerMove = useCallback((e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const scaleX = rect.width > 0 ? 220 / rect.width : 0.35;
    const scaleY = rect.height > 0 ? 220 / rect.height : 0.35;
    setFraming((prev) => ({
      ...prev,
      panX: Math.round(clamp(drag.startPanX - dx * scaleX, MIN_PAN, MAX_PAN)),
      panY: Math.round(clamp(drag.startPanY - dy * scaleY, MIN_PAN, MAX_PAN)),
    }));
  }, []);

  const onStagePointerUp = useCallback((e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      dragRef.current = null;
      setIsPanning(false);
    }
  }, []);

  const handleDownload = useCallback(() => {
    if (!asset) return;
    setExportStatus({ kind: 'idle', text: '' });

    const outCanvas = document.createElement('canvas');
    outCanvas.width = BANNER_WIDTH;
    outCanvas.height = BANNER_HEIGHT;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) {
      setExportStatus({ kind: 'error', text: ui.errorExport });
      return;
    }

    // Export strictly clean artwork + optional safe-zone text — NEVER guide overlays!
    renderCleanBanner(ctx, BANNER_WIDTH, BANNER_HEIGHT, asset, framing, overlay);

    const mime = exportFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
    const qualityArg = exportFormat === 'jpeg' ? jpegQuality : undefined;
    const filename = buildExportFilename(asset.name, exportFormat);

    outCanvas.toBlob(
      (blob) => {
        if (!blob) {
          setExportStatus({ kind: 'error', text: ui.errorExport });
          return;
        }
        setEstimatedBytes(blob.size);
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 30000);
        setExportStatus({
          kind: 'ok',
          text: `${ui.downloadSuccess} ${filename} (${formatBytes(lang, blob.size)})`,
        });
      },
      mime,
      qualityArg,
    );
  }, [asset, framing, overlay, exportFormat, jpegQuality, ui.errorExport, ui.downloadSuccess, lang]);

  const audit = useMemo(() => {
    const w = asset?.width ?? BANNER_WIDTH;
    const h = asset?.height ?? BANNER_HEIGHT;
    const size = estimatedBytes ?? 0;
    return auditBannerSpecs(w, h, size);
  }, [asset, estimatedBytes]);

  const sizeColors = statusBadgeColors(audit.fileSize.status);
  const sizeProgressPct = clamp((audit.fileSize.decimalFraction || 0) * 100, 0, 100);
  const sizeLabel =
    audit.fileSize.status === 'pass'
      ? ui.statusPass
      : audit.fileSize.status === 'warn'
        ? ui.statusWarn
        : ui.statusFail;
  const sizeHint =
    audit.fileSize.status === 'pass'
      ? ui.sizePassHint
      : audit.fileSize.status === 'warn'
        ? ui.sizeWarnHint
        : ui.sizeFailHint;

  const toggleGuide = (key: keyof GuideToggles) => {
    setGuides((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="stack" dir={dir} style={{ gap: '1.25rem', maxWidth: '100%', minWidth: 0 }}>
      {/* Hero Interactive 2560x1440 Stage Panel */}
      <section className="panel stack" style={{ gap: '0.85rem', minWidth: 0 }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.6rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
            <IconPhoto size={20} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.stageHeading}</h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span
              className="meta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.28rem 0.65rem',
                borderRadius: '999px',
                background: sizeColors.bg,
                color: sizeColors.fg,
                border: `1px solid ${sizeColors.border}`,
                fontWeight: 600,
                fontSize: '0.82rem',
              }}
            >
              {audit.fileSize.status === 'pass' ? (
                <IconCircleCheck size={15} aria-hidden="true" />
              ) : (
                <IconAlertTriangle size={15} aria-hidden="true" />
              )}
              <span>{sizeLabel}</span>
              {estimatedBytes !== null && (
                <span style={LTR_NUM}>· {formatBytes(lang, estimatedBytes)}</span>
              )}
            </span>

            <button
              type="button"
              className="btn"
              onClick={loadSampleArtwork}
              style={{ fontSize: '0.85rem', padding: '0.35rem 0.7rem' }}
            >
              <IconSparkles size={16} aria-hidden="true" />
              {ui.loadSampleButton}
            </button>
          </div>
        </div>

        <p className="meta" style={{ margin: 0 }}>
          {ui.stageHint}
        </p>

        {/* Interactive 16:9 Canvas Stage */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={onDrop}
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '16 / 9',
            borderRadius: '12px',
            overflow: 'hidden',
            background: '#050814',
            border: isDragOver
              ? '2px dashed #34D399'
              : '1px solid var(--border, rgba(148,163,184,0.28))',
            boxShadow: '0 10px 30px rgba(2, 6, 23, 0.2)',
            touchAction: 'none',
          }}
        >
          <canvas
            ref={stageCanvasRef}
            width={PREVIEW_CANVAS_WIDTH}
            height={PREVIEW_CANVAS_HEIGHT}
            role="img"
            aria-label={ui.canvasAria}
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onPointerUp={onStagePointerUp}
            onPointerCancel={onStagePointerUp}
            style={{
              display: 'block',
              width: '100%',
              height: '100%',
              cursor: isPanning ? 'grabbing' : 'grab',
            }}
          />
        </div>

        {/* Inline Guide Legend & Quick Toggles */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.45rem',
            alignItems: 'center',
          }}
          role="group"
          aria-label={ui.legendLabel}
        >
          {(ZONE_ORDER as ZoneKey[]).map((key) => {
            const spec = BANNER_ZONES[key];
            const active = guides[key];
            return (
              <button
                key={key}
                type="button"
                className="btn"
                aria-pressed={active}
                onClick={() => toggleGuide(key)}
                style={{
                  fontSize: '0.8rem',
                  padding: '0.3rem 0.62rem',
                  borderColor: active ? spec.color : undefined,
                  opacity: active ? 1 : 0.62,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    display: 'inline-block',
                    width: '9px',
                    height: '9px',
                    borderRadius: '2px',
                    background: spec.color,
                  }}
                />
                <span>{zoneLabels[key]}</span>
                <span style={{ ...LTR_NUM, fontSize: '0.75rem', opacity: 0.85 }}>
                  {spec.rect.w}×{spec.rect.h}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            className="btn"
            aria-pressed={guides.crosshair}
            onClick={() => toggleGuide('crosshair')}
            style={{
              fontSize: '0.8rem',
              padding: '0.3rem 0.62rem',
              opacity: guides.crosshair ? 1 : 0.62,
            }}
          >
            {guides.crosshair ? (
              <IconEye size={14} aria-hidden="true" />
            ) : (
              <IconEyeOff size={14} aria-hidden="true" />
            )}
            <span>{ui.guideCrosshair}</span>
          </button>

          <button
            type="button"
            className="btn"
            aria-pressed={guides.dimOutside}
            onClick={() => toggleGuide('dimOutside')}
            style={{
              fontSize: '0.8rem',
              padding: '0.3rem 0.62rem',
              opacity: guides.dimOutside ? 1 : 0.62,
            }}
          >
            <span>{ui.guideDimOutside}</span>
          </button>
        </div>
      </section>

      {/* Live 4-Device Mockup Strip */}
      <section className="panel stack" style={{ gap: '0.9rem', minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            gap: '0.4rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconDeviceDesktop size={20} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.mockupsHeading}</h2>
          </div>
          <span className="meta">{ui.mockupsHint}</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '0.9rem',
            alignItems: 'start',
          }}
        >
          {/* Phone Mockup */}
          <div
            style={{
              borderRadius: '14px',
              border: '1px solid var(--border, rgba(148,163,184,0.28))',
              padding: '0.7rem',
              background: 'var(--surface, rgba(15,23,42,0.03))',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem',
              minWidth: 0,
            }}
          >
            <div className="row" style={{ justifyContent: 'space-between', gap: '0.4rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 650, fontSize: '0.88rem' }}>
                <IconDeviceMobile size={16} aria-hidden="true" />
                {ui.mockupPhone}
              </span>
              <span className="meta" style={{ ...LTR_NUM, fontSize: '0.76rem' }}>
                1546×423
              </span>
            </div>

            <div
              style={{
                borderRadius: '18px',
                border: '3px solid #1E293B',
                background: '#0F172A',
                padding: '8px 6px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  width: '36px',
                  height: '4px',
                  borderRadius: '999px',
                  background: '#334155',
                  alignSelf: 'center',
                }}
              />
              <canvas
                ref={phoneCanvasRef}
                width={618}
                height={169}
                role="img"
                aria-label={`${ui.mockupPreviewAlt}: ${ui.mockupPhone}`}
                style={{
                  width: '100%',
                  aspectRatio: '1546 / 423',
                  display: 'block',
                  borderRadius: '6px',
                  background: '#050814',
                }}
              />
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '0 4px',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '999px',
                    background: 'linear-gradient(135deg, #22D3EE, #6366F1)',
                    flexShrink: 0,
                  }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      color: '#F1F5F9',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {overlay.title.trim() || ui.defaultOverlayTitle}
                  </div>
                  <div style={{ color: '#94A3B8', fontSize: '0.62rem' }}>
                    {ui.mockupChannelHandle}
                  </div>
                </div>
                <span
                  style={{
                    background: '#F1F5F9',
                    color: '#0F172A',
                    fontSize: '0.6rem',
                    fontWeight: 700,
                    padding: '3px 7px',
                    borderRadius: '999px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {ui.mockupSubscribe}
                </span>
              </div>
            </div>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.mockupPhoneNote}
            </span>
          </div>

          {/* Tablet Mockup */}
          <div
            style={{
              borderRadius: '14px',
              border: '1px solid var(--border, rgba(148,163,184,0.28))',
              padding: '0.7rem',
              background: 'var(--surface, rgba(15,23,42,0.03))',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem',
              minWidth: 0,
            }}
          >
            <div className="row" style={{ justifyContent: 'space-between', gap: '0.4rem' }}>
              <span style={{ fontWeight: 650, fontSize: '0.88rem' }}>{ui.mockupTablet}</span>
              <span className="meta" style={{ ...LTR_NUM, fontSize: '0.76rem' }}>
                1855×423
              </span>
            </div>

            <div
              style={{
                borderRadius: '12px',
                border: '4px solid #1E293B',
                background: '#0F172A',
                padding: '6px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <canvas
                ref={tabletCanvasRef}
                width={742}
                height={169}
                role="img"
                aria-label={`${ui.mockupPreviewAlt}: ${ui.mockupTablet}`}
                style={{
                  width: '100%',
                  aspectRatio: '1855 / 423',
                  display: 'block',
                  borderRadius: '4px',
                  background: '#050814',
                }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '2px 4px 4px' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '999px',
                    background: 'linear-gradient(135deg, #FBBF24, #F43F5E)',
                    flexShrink: 0,
                  }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      height: '7px',
                      width: '55%',
                      borderRadius: '4px',
                      background: '#334155',
                      marginBottom: '5px',
                    }}
                  />
                  <div
                    style={{
                      height: '5px',
                      width: '36%',
                      borderRadius: '4px',
                      background: '#1E293B',
                    }}
                  />
                </div>
              </div>
            </div>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.mockupTabletNote}
            </span>
          </div>

          {/* Desktop Mockup */}
          <div
            style={{
              borderRadius: '14px',
              border: '1px solid var(--border, rgba(148,163,184,0.28))',
              padding: '0.7rem',
              background: 'var(--surface, rgba(15,23,42,0.03))',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem',
              minWidth: 0,
            }}
          >
            <div className="row" style={{ justifyContent: 'space-between', gap: '0.4rem' }}>
              <span style={{ fontWeight: 650, fontSize: '0.88rem' }}>{ui.mockupDesktop}</span>
              <span className="meta" style={{ ...LTR_NUM, fontSize: '0.76rem' }}>
                2560×423
              </span>
            </div>

            <div
              style={{
                borderRadius: '10px',
                border: '1px solid #334155',
                background: '#0F172A',
                overflow: 'hidden',
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  display: 'flex',
                  gap: '4px',
                  padding: '5px 7px',
                  background: '#1E293B',
                }}
              >
                <span style={{ width: '6px', height: '6px', borderRadius: '999px', background: '#EF4444' }} />
                <span style={{ width: '6px', height: '6px', borderRadius: '999px', background: '#F59E0B' }} />
                <span style={{ width: '6px', height: '6px', borderRadius: '999px', background: '#10B981' }} />
              </div>
              <div style={{ padding: '6px' }}>
                <canvas
                  ref={desktopCanvasRef}
                  width={800}
                  height={132}
                  role="img"
                  aria-label={`${ui.mockupPreviewAlt}: ${ui.mockupDesktop}`}
                  style={{
                    width: '100%',
                    aspectRatio: '2560 / 423',
                    display: 'block',
                    borderRadius: '4px',
                    background: '#050814',
                  }}
                />
                <div
                  aria-hidden="true"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '5px',
                    marginTop: '7px',
                  }}
                >
                  <span style={{ aspectRatio: '16/9', borderRadius: '3px', background: '#1E293B' }} />
                  <span style={{ aspectRatio: '16/9', borderRadius: '3px', background: '#1E293B' }} />
                  <span style={{ aspectRatio: '16/9', borderRadius: '3px', background: '#1E293B' }} />
                </div>
              </div>
            </div>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.mockupDesktopNote}
            </span>
          </div>

          {/* Smart TV Mockup */}
          <div
            style={{
              borderRadius: '14px',
              border: '1px solid var(--border, rgba(148,163,184,0.28))',
              padding: '0.7rem',
              background: 'var(--surface, rgba(15,23,42,0.03))',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem',
              minWidth: 0,
            }}
          >
            <div className="row" style={{ justifyContent: 'space-between', gap: '0.4rem' }}>
              <span style={{ fontWeight: 650, fontSize: '0.88rem' }}>{ui.mockupTv}</span>
              <span className="meta" style={{ ...LTR_NUM, fontSize: '0.76rem' }}>
                2560×1440
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div
                style={{
                  width: '100%',
                  borderRadius: '8px',
                  border: '4px solid #0F172A',
                  background: '#050814',
                  overflow: 'hidden',
                  boxShadow: '0 6px 18px rgba(2,6,23,0.28)',
                }}
              >
                <canvas
                  ref={tvCanvasRef}
                  width={640}
                  height={360}
                  role="img"
                  aria-label={`${ui.mockupPreviewAlt}: ${ui.mockupTv}`}
                  style={{
                    width: '100%',
                    aspectRatio: '16 / 9',
                    display: 'block',
                  }}
                />
              </div>
              <div
                aria-hidden="true"
                style={{
                  width: '22%',
                  height: '5px',
                  background: '#334155',
                  borderRadius: '0 0 2px 2px',
                }}
              />
              <div
                aria-hidden="true"
                style={{
                  width: '44%',
                  height: '4px',
                  background: '#1E293B',
                  borderRadius: '999px',
                }}
              />
            </div>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.mockupTvNote}
            </span>
          </div>
        </div>
      </section>

      {/* Main Studio Controls Split */}
      <div className="split" style={{ alignItems: 'start', minWidth: 0 }}>
        {/* Left Column: Upload + Framing + Title Overlay */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Artwork Upload */}
          <section className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconPhotoUp size={20} aria-hidden="true" />
              <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.artworkHeading}</h2>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={onDrop}
              style={{
                border: isDragOver
                  ? '2px dashed #10B981'
                  : '1.5px dashed var(--border, rgba(148,163,184,0.45))',
                borderRadius: '12px',
                padding: '1rem',
                textAlign: 'center',
                background: isDragOver ? 'rgba(16, 185, 129, 0.08)' : 'transparent',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <IconUpload size={22} aria-hidden="true" />
              <strong style={{ fontSize: '0.94rem' }}>{ui.dropPrompt}</strong>
              <span className="meta" style={{ fontSize: '0.8rem' }}>
                {ui.dropSubhint}
              </span>

              <input
                ref={fileInputRef}
                type="file"
                accept={[...ACCEPTED_IMAGE_MIMES, ...ACCEPTED_IMAGE_EXTENSIONS].join(',')}
                aria-label={ui.chooseFileButton}
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImageFile(file);
                  e.target.value = '';
                }}
              />

              <div className="actions" style={{ justifyContent: 'center', marginTop: '0.2rem' }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <IconUpload size={16} aria-hidden="true" />
                  {ui.chooseFileButton}
                </button>
                <button type="button" className="btn" onClick={loadSampleArtwork}>
                  <IconSparkles size={16} aria-hidden="true" />
                  {ui.loadSampleButton}
                </button>
              </div>
            </div>

            {asset && (
              <div
                className="row"
                style={{
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '0.4rem',
                  fontSize: '0.84rem',
                }}
              >
                <span className="meta" style={{ fontWeight: 600 }}>
                  {asset.isSample ? ui.sampleBadge : ui.uploadedBadge}
                </span>
                <span className="meta" style={LTR_NUM}>
                  {ui.sourceDimensionsLabel}: {asset.width} × {asset.height}
                  {asset.sizeBytes > 0 ? ` · ${formatBytes(lang, asset.sizeBytes)}` : ''}
                </span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '8px',
                  background: 'rgba(239, 68, 68, 0.12)',
                  color: '#DC2626',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  fontSize: '0.85rem',
                }}
              >
                <IconAlertTriangle size={16} aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}
          </section>

          {/* Framing Controls */}
          <section className="panel stack" style={{ gap: '0.8rem', minWidth: 0 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconAdjustments size={20} aria-hidden="true" />
                <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.framingHeading}</h2>
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => setFraming(DEFAULT_FRAMING)}
                style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
              >
                <IconRefresh size={14} aria-hidden="true" />
                {common.reset}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.fitModeLabel}
              </span>
              <div className="pair" style={{ gap: '0.5rem' }}>
                {(['cover', 'contain'] as FitMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={framing.fitMode === mode ? 'btn primary' : 'btn'}
                    aria-pressed={framing.fitMode === mode}
                    onClick={() => setFraming((prev) => ({ ...prev, fitMode: mode }))}
                  >
                    {framing.fitMode === mode && <IconCheck size={15} aria-hidden="true" />}
                    {mode === 'cover' ? ui.fitCover : ui.fitContain}
                  </button>
                ))}
              </div>
            </div>

            <Range
              label={ui.zoomLabel}
              value={Number(framing.zoom.toFixed(2))}
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              unit="×"
              onChange={(zoom) => setFraming((prev) => ({ ...prev, zoom }))}
            />

            <div className="pair" style={{ gap: '0.75rem' }}>
              <Range
                label={ui.panXLabel}
                value={framing.panX}
                min={MIN_PAN}
                max={MAX_PAN}
                step={1}
                onChange={(panX) => setFraming((prev) => ({ ...prev, panX }))}
              />
              <Range
                label={ui.panYLabel}
                value={framing.panY}
                min={MIN_PAN}
                max={MAX_PAN}
                step={1}
                onChange={(panY) => setFraming((prev) => ({ ...prev, panY }))}
              />
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.bgColorLabel}
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
                <input
                  type="color"
                  aria-label={ui.bgColorLabel}
                  value={sanitizeHexColor(framing.bgColor, DEFAULT_FRAMING.bgColor)}
                  onChange={(e) => setFraming((prev) => ({ ...prev, bgColor: e.target.value }))}
                  style={{ width: '36px', height: '30px', padding: 0, border: 'none', background: 'none', cursor: 'pointer' }}
                />
                {BG_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`${ui.bgColorLabel} ${swatch}`}
                    onClick={() => setFraming((prev) => ({ ...prev, bgColor: swatch }))}
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '6px',
                      background: swatch,
                      border:
                        framing.bgColor.toUpperCase() === swatch
                          ? '2px solid #10B981'
                          : '1px solid rgba(148,163,184,0.5)',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* Safe-Zone Title & Tagline Overlay */}
          <section className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.overlayHeading}</h2>
              <button
                type="button"
                className={overlay.enabled ? 'btn primary' : 'btn'}
                aria-pressed={overlay.enabled}
                onClick={() => setOverlay((prev) => ({ ...prev, enabled: !prev.enabled }))}
                style={{ fontSize: '0.8rem', padding: '0.3rem 0.65rem' }}
              >
                {overlay.enabled ? ui.onLabel : ui.offLabel}
              </button>
            </div>

            <label className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.overlayTitleLabel}
              </span>
              <input
                type="text"
                maxLength={MAX_OVERLAY_TITLE_LENGTH}
                value={overlay.title}
                placeholder={ui.overlayTitlePlaceholder}
                onChange={(e) => setOverlay((prev) => ({ ...prev, title: e.target.value }))}
              />
            </label>

            <label className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.overlayTaglineLabel}
              </span>
              <input
                type="text"
                maxLength={MAX_OVERLAY_TAGLINE_LENGTH}
                value={overlay.tagline}
                placeholder={ui.overlayTaglinePlaceholder}
                onChange={(e) => setOverlay((prev) => ({ ...prev, tagline: e.target.value }))}
              />
            </label>

            <Range
              label={ui.overlayScaleLabel}
              value={overlay.scalePct}
              min={MIN_TEXT_SCALE}
              max={MAX_TEXT_SCALE}
              step={2}
              unit="%"
              onChange={(scalePct) => setOverlay((prev) => ({ ...prev, scalePct }))}
            />

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.overlayAlignLabel}
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.4rem' }}>
                {(['left', 'center', 'right'] as TextAlignMode[]).map((align) => (
                  <button
                    key={align}
                    type="button"
                    className={overlay.align === align ? 'btn primary' : 'btn'}
                    aria-pressed={overlay.align === align}
                    onClick={() => setOverlay((prev) => ({ ...prev, align }))}
                    style={{ fontSize: '0.82rem', padding: '0.35rem 0.45rem' }}
                  >
                    {align === 'left'
                      ? ui.alignLeft
                      : align === 'center'
                        ? ui.alignCenter
                        : ui.alignRight}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
                <span className="meta" style={{ fontWeight: 600, marginInlineEnd: '0.2rem' }}>
                  {ui.overlayColorLabel}
                </span>
                <input
                  type="color"
                  aria-label={ui.overlayColorLabel}
                  value={sanitizeHexColor(overlay.color, '#FFFFFF')}
                  onChange={(e) => setOverlay((prev) => ({ ...prev, color: e.target.value }))}
                  style={{ width: '32px', height: '26px', padding: 0, border: 'none', background: 'none', cursor: 'pointer' }}
                />
                {TEXT_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`${ui.overlayColorLabel} ${swatch}`}
                    onClick={() => setOverlay((prev) => ({ ...prev, color: swatch }))}
                    style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '6px',
                      background: swatch,
                      border:
                        overlay.color.toUpperCase() === swatch
                          ? '2px solid #10B981'
                          : '1px solid rgba(148,163,184,0.5)',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={overlay.backdrop}
                  onChange={(e) => setOverlay((prev) => ({ ...prev, backdrop: e.target.checked }))}
                />
                <span>{ui.overlayBackdropLabel}</span>
              </label>
            </div>
          </section>
        </div>

        {/* Right Column: Export Compliance + Guides + Official Dimensions Table */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* 6 MB Compliance & Export Panel */}
          <section className="panel stack" style={{ gap: '0.85rem', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconDownload size={20} aria-hidden="true" />
              <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.exportHeading}</h2>
            </div>

            {/* Live Compliance Box */}
            <div
              style={{
                borderRadius: '12px',
                padding: '0.85rem',
                background: sizeColors.bg,
                border: `1px solid ${sizeColors.border}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: sizeColors.fg }}>
                  {audit.fileSize.status === 'pass' ? (
                    <IconCircleCheck size={18} aria-hidden="true" />
                  ) : (
                    <IconAlertTriangle size={18} aria-hidden="true" />
                  )}
                  {sizeLabel}
                </span>
                <span style={{ ...LTR_NUM, fontWeight: 700, fontSize: '0.96rem', color: sizeColors.fg }}>
                  {estimating || estimatedBytes === null
                    ? ui.calculatingLabel
                    : formatBytes(lang, estimatedBytes)}
                </span>
              </div>

              {/* Capacity Progress Bar */}
              <div
                aria-hidden="true"
                style={{
                  width: '100%',
                  height: '7px',
                  borderRadius: '999px',
                  background: 'rgba(15, 23, 42, 0.14)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${sizeProgressPct}%`,
                    height: '100%',
                    borderRadius: '999px',
                    background: sizeColors.fg,
                    transition: 'width 180ms ease',
                  }}
                />
              </div>

              <div className="row" style={{ justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap', fontSize: '0.8rem' }}>
                <span>{sizeHint}</span>
                {estimatedBytes !== null && (
                  <span style={{ ...LTR_NUM, fontWeight: 600 }}>
                    {formatPercent(lang, audit.fileSize.decimalFraction)} {ui.limitShareLabel}
                  </span>
                )}
              </div>

              {audit.fileSize.status === 'fail' && exportFormat === 'png' && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setExportFormat('jpeg')}
                  style={{ alignSelf: 'flex-start', fontSize: '0.82rem', padding: '0.32rem 0.65rem' }}
                >
                  {ui.switchToJpegButton}
                </button>
              )}
            </div>

            {/* Source Resolution Advisory */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.82rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconInfoCircle size={15} aria-hidden="true" />
                <span className="meta">{ui.resolutionOkHint}</span>
              </div>
              {!audit.resolution.meetsMinimum && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#B45309' }}>
                  <IconAlertTriangle size={15} aria-hidden="true" />
                  <span>{ui.sourceSmallWarn}</span>
                </div>
              )}
              {!audit.resolution.aspectOk && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#B45309' }}>
                  <IconAlertTriangle size={15} aria-hidden="true" />
                  <span>{ui.sourceAspectWarn}</span>
                </div>
              )}
            </div>

            {/* Format Picker */}
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.formatLabel}
              </span>
              <div className="pair" style={{ gap: '0.5rem' }}>
                <button
                  type="button"
                  className={exportFormat === 'png' ? 'btn primary' : 'btn'}
                  aria-pressed={exportFormat === 'png'}
                  onClick={() => setExportFormat('png')}
                >
                  {ui.formatPng}
                </button>
                <button
                  type="button"
                  className={exportFormat === 'jpeg' ? 'btn primary' : 'btn'}
                  aria-pressed={exportFormat === 'jpeg'}
                  onClick={() => setExportFormat('jpeg')}
                >
                  {ui.formatJpeg}
                </button>
              </div>
            </div>

            {exportFormat === 'jpeg' && (
              <Range
                label={ui.qualityLabel}
                value={Math.round(jpegQuality * 100)}
                min={Math.round(MIN_JPEG_QUALITY * 100)}
                max={Math.round(100)}
                step={1}
                unit="%"
                onChange={(pct) => setJpegQuality(clamp(pct / 100, MIN_JPEG_QUALITY, 1))}
              />
            )}

            <div className="stat" style={{ padding: '0.65rem 0.85rem' }}>
              <span className="meta">{ui.estimatedSizeLabel}</span>
              <strong style={LTR_NUM}>
                {estimating || estimatedBytes === null
                  ? ui.calculatingLabel
                  : `${formatBytes(lang, estimatedBytes)} / ${formatBytes(lang, BANNER_MAX_BYTES_DECIMAL)}`}
              </strong>
            </div>

            <button type="button" className="btn primary" onClick={handleDownload} style={{ width: '100%', justifyContent: 'center' }}>
              <IconDownload size={18} aria-hidden="true" />
              {ui.downloadButton} ({exportFormat.toUpperCase()})
            </button>

            {exportStatus.kind !== 'idle' && (
              <div
                role={exportStatus.kind === 'error' ? 'alert' : 'status'}
                aria-live="polite"
                style={{
                  fontSize: '0.84rem',
                  padding: '0.5rem 0.7rem',
                  borderRadius: '8px',
                  background:
                    exportStatus.kind === 'ok'
                      ? 'rgba(16, 185, 129, 0.12)'
                      : 'rgba(239, 68, 68, 0.12)',
                  color: exportStatus.kind === 'ok' ? '#059669' : '#DC2626',
                  overflowWrap: 'anywhere',
                }}
              >
                {exportStatus.text}
              </div>
            )}
          </section>

          {/* Guide Visibility Checklist Panel */}
          <section className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.guidesHeading}</h2>
            <p className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
              {ui.guidesToggleHint}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.45rem' }}>
              {([
                { key: 'tv' as const, label: ui.zoneTv, color: BANNER_ZONES.tv.color },
                { key: 'desktop' as const, label: ui.zoneDesktop, color: BANNER_ZONES.desktop.color },
                { key: 'tablet' as const, label: ui.zoneTablet, color: BANNER_ZONES.tablet.color },
                { key: 'mobile' as const, label: ui.zoneMobile, color: BANNER_ZONES.mobile.color },
                { key: 'crosshair' as const, label: ui.guideCrosshair, color: '#CBD5E1' },
                { key: 'dimOutside' as const, label: ui.guideDimOutside, color: '#64748B' },
              ]).map((item) => {
                const active = guides[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    className="btn"
                    aria-pressed={active}
                    onClick={() => toggleGuide(item.key)}
                    style={{
                      justifyContent: 'space-between',
                      fontSize: '0.82rem',
                      padding: '0.4rem 0.62rem',
                      opacity: active ? 1 : 0.65,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '2px',
                          background: item.color,
                        }}
                      />
                      <span>{item.label}</span>
                    </span>
                    {active ? (
                      <IconEye size={14} aria-hidden="true" />
                    ) : (
                      <IconEyeOff size={14} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Official YouTube Dimensions Reference Table */}
          <section className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.specsHeading}</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colDevice}</th>
                    <th>{ui.colSize}</th>
                    <th>{ui.colOffset}</th>
                    <th>{ui.colCrop}</th>
                    <th>{ui.colShare}</th>
                    <th>{ui.colRatio}</th>
                  </tr>
                </thead>
                <tbody>
                  {(ZONE_ORDER as ZoneKey[]).map((key) => {
                    const spec = BANNER_ZONES[key];
                    const cropText =
                      spec.sideCropPx === 0 && spec.topBottomCropPx === 0
                        ? ui.cropNone
                        : spec.sideCropPx === 0
                          ? `${formatNumber(lang, spec.topBottomCropPx)} ${ui.cropTopBottom}`
                          : `${formatNumber(lang, spec.sideCropPx)} ${ui.cropSides} · ${formatNumber(lang, spec.topBottomCropPx)} ${ui.cropTopBottom}`;
                    return (
                      <tr key={key}>
                        <td>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                            <span
                              aria-hidden="true"
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '2px',
                                background: spec.color,
                              }}
                            />
                            {zoneLabels[key]}
                          </span>
                        </td>
                        <td style={LTR_NUM}>
                          {spec.rect.w}×{spec.rect.h}
                        </td>
                        <td style={LTR_NUM}>
                          ({spec.rect.x}, {spec.rect.y})
                        </td>
                        <td style={LTR_NUM}>{cropText}</td>
                        <td style={LTR_NUM}>{formatPercent(lang, spec.areaFraction)}</td>
                        <td style={LTR_NUM}>
                          {formatNumber(lang, spec.aspectRatio, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                          :1
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
