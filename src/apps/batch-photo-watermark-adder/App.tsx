import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconEye,
  IconInfoCircle,
  IconLayoutGrid,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconTypography,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_LOGO_EXTENSIONS,
  ACCEPTED_LOGO_MIMES,
  ACCEPTED_PHOTO_EXTENSIONS,
  ACCEPTED_PHOTO_MIMES,
  ANCHOR_POINTS,
  buildCanvasFontCss,
  buildOutputFilename,
  computeAnchorPosition,
  computeLogoDimensions,
  computePillMetrics,
  computeProportionalFontSize,
  computeSafeMarginPx,
  computeTileGrid,
  dedupeFilenames,
  DEFAULT_BADGE_HEX,
  DEFAULT_COLOR_HEX,
  DEFAULT_QUALITY_PCT,
  DEFAULT_SETTINGS,
  DEFAULT_SUFFIX,
  DEMO_FILENAME,
  DEMO_HEIGHT,
  DEMO_WIDTH,
  EXPORT_FORMATS,
  FONT_FAMILIES,
  formatByteSize,
  hexToRgba,
  isValidHexColor,
  MAX_BATCH_FILES,
  MAX_MARGIN_PCT,
  MAX_OPACITY_PCT,
  MAX_QUALITY_PCT,
  MAX_ROTATION_DEG,
  MAX_SUFFIX_LENGTH,
  MAX_TEXT_LENGTH,
  MAX_TEXT_SIZE_PCT,
  MAX_TILE_ANGLE_DEG,
  MAX_TILE_GAP_X_PCT,
  MAX_TILE_GAP_Y_PCT,
  MAX_LOGO_SCALE_PCT,
  MIN_LOGO_SCALE_PCT,
  MIN_MARGIN_PCT,
  MIN_OPACITY_PCT,
  MIN_QUALITY_PCT,
  MIN_ROTATION_DEG,
  MIN_TEXT_SIZE_PCT,
  MIN_TILE_ANGLE_DEG,
  MIN_TILE_GAP_X_PCT,
  MIN_TILE_GAP_Y_PCT,
  normalizeHexColor,
  TEXT_BACKDROP_STYLES,
  validateBatchAdmission,
  validateLogoFileMeta,
  validatePhotoFileMeta,
  WATERMARK_PRESETS,
  type AnchorPoint,
  type ExportFormat,
  type FontFamilyId,
  type PresetId,
  type TextBackdropStyle,
  type WatermarkSettings,
} from './watermark';

type QueuePhoto = {
  id: string;
  name: string;
  width: number;
  height: number;
  sizeBytes: number;
  image: HTMLCanvasElement | HTMLImageElement;
  thumbUrl: string;
  objectUrl: string;
  isDemo: boolean;
};

type LogoAsset = {
  name: string;
  width: number;
  height: number;
  sizeBytes: number;
  image: HTMLImageElement;
  objectUrl: string;
};

type ExportProgress = {
  active: boolean;
  done: number;
  total: number;
  finished: boolean;
};

type MeasuredStamp = {
  width: number;
  height: number;
  fontSizePx: number;
  fontCss: string;
  pillRadius: number;
  pillWidth: number;
  pillHeight: number;
  logoWidth: number;
  logoHeight: number;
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

function createDemoArchitecturalCanvas(): HTMLCanvasElement {
  const w = DEMO_WIDTH;
  const h = DEMO_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const horizonY = h * 0.68;

  // Dusk architectural sky gradient
  const sky = ctx.createLinearGradient(0, 0, w, horizonY);
  sky.addColorStop(0.0, '#162134');
  sky.addColorStop(0.32, '#2B4160');
  sky.addColorStop(0.64, '#7E6D7C');
  sky.addColorStop(0.86, '#D49A75');
  sky.addColorStop(1.0, '#F3CFA2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 2);

  // Soft solar glow behind gallery colonnade
  const glow = ctx.createRadialGradient(w * 0.78, horizonY * 0.66, 20, w * 0.78, horizonY * 0.66, w * 0.48);
  glow.addColorStop(0, 'rgba(255, 232, 188, 0.78)');
  glow.addColorStop(0.35, 'rgba(244, 178, 122, 0.28)');
  glow.addColorStop(1, 'rgba(244, 178, 122, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, horizonY + 60);

  // Distant geometric ridge
  ctx.fillStyle = '#314055';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(w * 0.18, horizonY - h * 0.12);
  ctx.lineTo(w * 0.36, horizonY - h * 0.05);
  ctx.lineTo(w * 0.56, horizonY - h * 0.15);
  ctx.lineTo(w * 0.78, horizonY - h * 0.08);
  ctx.lineTo(w, horizonY - h * 0.13);
  ctx.lineTo(w, horizonY);
  ctx.closePath();
  ctx.fill();

  // Reflecting pool water plane
  const pool = ctx.createLinearGradient(0, horizonY, 0, h);
  pool.addColorStop(0.0, '#9E7B73');
  pool.addColorStop(0.24, '#47566B');
  pool.addColorStop(0.68, '#1E2A3A');
  pool.addColorStop(1.0, '#111824');
  ctx.fillStyle = pool;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Concrete brutalist pavilion platform
  ctx.fillStyle = '#D8D1C7';
  ctx.fillRect(w * 0.08, horizonY - h * 0.025, w * 0.84, h * 0.032);
  ctx.fillStyle = '#9F978D';
  ctx.fillRect(w * 0.08, horizonY + h * 0.004, w * 0.84, h * 0.012);

  // Warm shadowed wall interior behind arches
  const interior = ctx.createLinearGradient(w * 0.12, h * 0.18, w * 0.88, horizonY);
  interior.addColorStop(0, '#4B4440');
  interior.addColorStop(0.55, '#6C5D53');
  interior.addColorStop(1, '#A68366');
  ctx.fillStyle = interior;
  ctx.fillRect(w * 0.14, h * 0.18, w * 0.68, horizonY - h * 0.18 - h * 0.025);

  // Cutout sky-lit arch openings
  const archCount = 4;
  const wallLeft = w * 0.18;
  const wallSpan = w * 0.56;
  const archGap = w * 0.032;
  const archW = (wallSpan - archGap * (archCount - 1)) / archCount;
  const archBaseY = horizonY - h * 0.025;
  const archSpringY = h * 0.37;

  for (let i = 0; i < archCount; i++) {
    const ax = wallLeft + i * (archW + archGap);
    const radius = archW / 2;
    const archSky = ctx.createLinearGradient(ax, archSpringY - radius, ax, archBaseY);
    archSky.addColorStop(0, '#2E4564');
    archSky.addColorStop(0.55, '#B4887A');
    archSky.addColorStop(1, '#F6D39D');
    ctx.fillStyle = archSky;
    ctx.beginPath();
    ctx.moveTo(ax, archBaseY);
    ctx.lineTo(ax, archSpringY);
    ctx.arc(ax + radius, archSpringY, radius, Math.PI, 0, false);
    ctx.lineTo(ax + archW, archBaseY);
    ctx.closePath();
    ctx.fill();

    // Soft vertical sunlit reflection below each arch
    const ref = ctx.createLinearGradient(ax, horizonY + 12, ax, h);
    ref.addColorStop(0, 'rgba(246, 211, 157, 0.34)');
    ref.addColorStop(0.45, 'rgba(180, 136, 122, 0.14)');
    ref.addColorStop(1, 'rgba(18, 25, 36, 0)');
    ctx.fillStyle = ref;
    ctx.fillRect(ax + 4, horizonY + 14, archW - 8, h * 0.25);
  }

  // Front travertine facade overlay framing crisp architectural lines
  const facadeGrad = ctx.createLinearGradient(0, h * 0.14, w, h * 0.14);
  facadeGrad.addColorStop(0, '#C8BFB2');
  facadeGrad.addColorStop(0.55, '#E4DDD2');
  facadeGrad.addColorStop(1, '#F1E2CC');
  ctx.fillStyle = facadeGrad;
  ctx.fillRect(w * 0.12, h * 0.14, w * 0.72, h * 0.095);

  // Subtle shadow lip under roof slab
  ctx.fillStyle = 'rgba(28, 24, 22, 0.26)';
  ctx.fillRect(w * 0.12, h * 0.235, w * 0.72, h * 0.012);

  // Subtle side monolith column on the right catching warm sunset light
  const monolith = ctx.createLinearGradient(w * 0.80, 0, w * 0.90, 0);
  monolith.addColorStop(0, '#A99C8E');
  monolith.addColorStop(0.45, '#DDD1C1');
  monolith.addColorStop(1, '#F2D5B3');
  ctx.fillStyle = monolith;
  ctx.fillRect(w * 0.80, h * 0.10, w * 0.09, horizonY - h * 0.10);

  // Diagonal warm sunlight shaft cutting softly across the pool
  const shaft = ctx.createLinearGradient(w * 0.76, h * 0.18, w * 0.26, h * 0.95);
  shaft.addColorStop(0, 'rgba(255, 225, 175, 0.22)');
  shaft.addColorStop(0.5, 'rgba(255, 212, 152, 0.07)');
  shaft.addColorStop(1, 'rgba(255, 212, 152, 0)');
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.moveTo(w * 0.74, h * 0.14);
  ctx.lineTo(w * 0.94, h * 0.14);
  ctx.lineTo(w * 0.52, h);
  ctx.lineTo(w * 0.18, h);
  ctx.closePath();
  ctx.fill();

  // Horizontal water shimmer ripples
  for (let i = 0; i < 28; i++) {
    const t = i / 27;
    const y = horizonY + 18 + Math.pow(t, 1.32) * (h - horizonY - 36);
    const rw = w * (0.12 + 0.34 * Math.abs(Math.sin(i * 1.73)));
    const rx = w * 0.5 + Math.cos(i * 2.1) * (w * 0.26) - rw / 2;
    ctx.fillStyle = `rgba(255, 232, 198, ${(0.12 * (1 - t * 0.72)).toFixed(3)})`;
    ctx.fillRect(rx, y, rw, 1.4 + t * 1.8);
  }

  // Subtle architectural stone micro-texture lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(w * 0.12, h * 0.185, w * 0.72, 1.5);
  ctx.fillRect(w * 0.12, h * 0.21, w * 0.72, 1);

  return canvas;
}

function createThumbDataUrl(source: HTMLCanvasElement | HTMLImageElement, maxEdge = 160): string {
  const sw = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth || 1;
  const sh = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight || 1;
  const scale = Math.min(1, maxEdge / Math.max(sw, sh));
  const tw = Math.max(1, Math.round(sw * scale));
  const th = Math.max(1, Math.round(sh * scale));
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(source, 0, 0, tw, th);
  return c.toDataURL('image/jpeg', 0.72);
}

function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; objectUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, objectUrl });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('decode_failed'));
    };
    img.src = objectUrl;
  });
}

function measureStamp(
  ctx: CanvasRenderingContext2D,
  targetWidth: number,
  targetHeight: number,
  settings: WatermarkSettings,
  logo: LogoAsset | null,
): MeasuredStamp | null {
  if (settings.mode === 'logo') {
    if (!logo) return null;
    const dims = computeLogoDimensions(
      targetWidth,
      targetHeight,
      logo.width,
      logo.height,
      settings.logoScalePct,
    );
    return {
      width: dims.width,
      height: dims.height,
      fontSizePx: 0,
      fontCss: '',
      pillRadius: 0,
      pillWidth: dims.width,
      pillHeight: dims.height,
      logoWidth: dims.width,
      logoHeight: dims.height,
    };
  }

  const text = settings.text.trim();
  if (!text) return null;

  const fontSizePx = computeProportionalFontSize(targetWidth, settings.textSizePct);
  const fontCss = buildCanvasFontCss(
    settings.fontFamily,
    fontSizePx,
    settings.bold,
    settings.italic,
  );
  ctx.save();
  ctx.font = fontCss;
  const measuredW = Math.max(fontSizePx * 0.5, ctx.measureText(text).width);
  ctx.restore();

  if (settings.backdropStyle === 'pill') {
    const pill = computePillMetrics(measuredW, fontSizePx);
    return {
      width: pill.width,
      height: pill.height,
      fontSizePx,
      fontCss,
      pillRadius: pill.radius,
      pillWidth: pill.width,
      pillHeight: pill.height,
      logoWidth: 0,
      logoHeight: 0,
    };
  }

  return {
    width: measuredW,
    height: fontSizePx * 1.24,
    fontSizePx,
    fontCss,
    pillRadius: 0,
    pillWidth: measuredW,
    pillHeight: fontSizePx * 1.24,
    logoWidth: 0,
    logoHeight: 0,
  };
}

function drawStampAtOrigin(
  ctx: CanvasRenderingContext2D,
  stamp: MeasuredStamp,
  settings: WatermarkSettings,
  logo: LogoAsset | null,
  colorHex: string,
  badgeHex: string,
): void {
  const alpha = settings.opacityPct / 100;

  if (settings.mode === 'logo' && logo) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      logo.image,
      -stamp.logoWidth / 2,
      -stamp.logoHeight / 2,
      stamp.logoWidth,
      stamp.logoHeight,
    );
    ctx.restore();
    return;
  }

  const text = settings.text.trim();
  if (!text) return;

  if (settings.backdropStyle === 'pill') {
    ctx.save();
    const pillAlpha = (settings.badgeOpacityPct / 100) * Math.max(0.35, alpha);
    drawRoundedRect(
      ctx,
      -stamp.pillWidth / 2,
      -stamp.pillHeight / 2,
      stamp.pillWidth,
      stamp.pillHeight,
      stamp.pillRadius,
    );
    ctx.fillStyle = hexToRgba(badgeHex, pillAlpha);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = Math.max(1, stamp.fontSizePx * 0.045);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.font = stamp.fontCss;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = hexToRgba(colorHex, alpha);

  if (settings.backdropStyle === 'shadow') {
    ctx.shadowColor = `rgba(0, 0, 0, ${(0.58 * alpha).toFixed(3)})`;
    ctx.shadowBlur = Math.max(2, stamp.fontSizePx * 0.28);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(1, stamp.fontSizePx * 0.09);
  }

  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function renderWatermarkedCanvas(
  canvas: HTMLCanvasElement,
  photo: QueuePhoto,
  settings: WatermarkSettings,
  logo: LogoAsset | null,
  colorHex: string,
  badgeHex: string,
  maxPreviewEdge: number | null,
): {
  stamp: MeasuredStamp | null;
  anchorPos: ReturnType<typeof computeAnchorPosition> | null;
  tileGrid: ReturnType<typeof computeTileGrid> | null;
} {
  const scale =
    maxPreviewEdge && Math.max(photo.width, photo.height) > maxPreviewEdge
      ? maxPreviewEdge / Math.max(photo.width, photo.height)
      : 1;
  const outW = Math.max(1, Math.round(photo.width * scale));
  const outH = Math.max(1, Math.round(photo.height * scale));

  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { stamp: null, anchorPos: null, tileGrid: null };

  ctx.clearRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo.image, 0, 0, outW, outH);

  const stamp = measureStamp(ctx, outW, outH, settings, logo);
  if (!stamp) return { stamp: null, anchorPos: null, tileGrid: null };

  if (settings.placement === 'tile') {
    const grid = computeTileGrid(
      outW,
      outH,
      stamp.width,
      stamp.height,
      settings.tileAngleDeg,
      settings.tileGapXPct,
      settings.tileGapYPct,
      settings.tileStagger,
    );
    for (const pt of grid.points) {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(grid.angleRad);
      drawStampAtOrigin(ctx, stamp, settings, logo, colorHex, badgeHex);
      ctx.restore();
    }
    return { stamp, anchorPos: null, tileGrid: grid };
  }

  const pos = computeAnchorPosition(
    outW,
    outH,
    stamp.width,
    stamp.height,
    settings.anchor,
    settings.marginPct,
    settings.rotationDeg,
  );
  ctx.save();
  ctx.translate(pos.centerX, pos.centerY);
  if (pos.rotationRad !== 0) {
    ctx.rotate(pos.rotationRad);
  }
  drawStampAtOrigin(ctx, stamp, settings, logo, colorHex, badgeHex);
  ctx.restore();

  return { stamp, anchorPos: pos, tileGrid: null };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  qualityPct: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const q = format === 'image/png' ? undefined : qualityPct / 100;
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('blob_failed'));
      },
      format,
      q,
    );
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(href), 20000);
}

export default function App({ ui }: AppProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const queueRef = useRef<QueuePhoto[]>([]);
  const logoRef = useRef<LogoAsset | null>(null);

  const [queue, setQueue] = useState<QueuePhoto[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [dragOver, setDragOver] = useState<boolean>(false);

  const [settings, setSettings] = useState<WatermarkSettings>(DEFAULT_SETTINGS);
  const [activePreset, setActivePreset] = useState<PresetId | null>('subtle-corner');
  const [colorHexInput, setColorHexInput] = useState<string>(DEFAULT_COLOR_HEX);
  const [badgeHexInput, setBadgeHexInput] = useState<string>(DEFAULT_BADGE_HEX);
  const [logo, setLogo] = useState<LogoAsset | null>(null);

  const [exportFormat, setExportFormat] = useState<ExportFormat>('image/jpeg');
  const [qualityPct, setQualityPct] = useState<number>(DEFAULT_QUALITY_PCT);
  const [suffix, setSuffix] = useState<string>(DEFAULT_SUFFIX);

  const [alertMessage, setAlertMessage] = useState<string>('');
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    active: false,
    done: 0,
    total: 0,
    finished: false,
  });

  const [metrics, setMetrics] = useState<{
    fontSizePx: number;
    stampWidth: number;
    stampHeight: number;
    marginPx: number;
    centerX: number;
    centerY: number;
    bboxWidth: number;
    bboxHeight: number;
    tileCount: number;
    tileCapped: boolean;
  }>({
    fontSizePx: 0,
    stampWidth: 0,
    stampHeight: 0,
    marginPx: 0,
    centerX: 0,
    centerY: 0,
    bboxWidth: 0,
    bboxHeight: 0,
    tileCount: 0,
    tileCapped: false,
  });

  queueRef.current = queue;
  logoRef.current = logo;

  const colorHexValid = isValidHexColor(colorHexInput);
  const resolvedColorHex = useMemo(
    () => normalizeHexColor(colorHexInput, DEFAULT_COLOR_HEX),
    [colorHexInput],
  );
  const badgeHexValid = isValidHexColor(badgeHexInput);
  const resolvedBadgeHex = useMemo(
    () => normalizeHexColor(badgeHexInput, DEFAULT_BADGE_HEX),
    [badgeHexInput],
  );

  const activePhoto = useMemo(
    () => queue.find((p) => p.id === activeId) ?? queue[0] ?? null,
    [queue, activeId],
  );

  const loadDemoPhoto = useCallback(() => {
    const demoCanvas = createDemoArchitecturalCanvas();
    const demoId = `demo-${Date.now()}`;
    const demoPhoto: QueuePhoto = {
      id: demoId,
      name: DEMO_FILENAME,
      width: DEMO_WIDTH,
      height: DEMO_HEIGHT,
      sizeBytes: 0,
      image: demoCanvas,
      thumbUrl: createThumbDataUrl(demoCanvas),
      objectUrl: '',
      isDemo: true,
    };
    setQueue((prev) => {
      const next = [demoPhoto, ...prev.filter((item) => !item.isDemo)];
      return next.slice(0, MAX_BATCH_FILES);
    });
    setActiveId(demoId);
    setAlertMessage('');
  }, []);

  useEffect(() => {
    loadDemoPhoto();
    return () => {
      for (const item of queueRef.current) {
        if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
      }
      if (logoRef.current?.objectUrl) {
        URL.revokeObjectURL(logoRef.current.objectUrl);
      }
    };
  }, [loadDemoPhoto]);

  const updateSetting = useCallback(
    <K extends keyof WatermarkSettings>(key: K, value: WatermarkSettings[K]) => {
      setActivePreset(null);
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const applyPreset = useCallback((presetId: PresetId) => {
    const preset = WATERMARK_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePreset(presetId);
    setSettings((prev) => ({ ...prev, ...preset.settings }));
    if (preset.settings.colorHex) setColorHexInput(preset.settings.colorHex);
    if (preset.settings.badgeHex) setBadgeHexInput(preset.settings.badgeHex);
    setAlertMessage('');
  }, []);

  const handleResetAll = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setActivePreset('subtle-corner');
    setColorHexInput(DEFAULT_COLOR_HEX);
    setBadgeHexInput(DEFAULT_BADGE_HEX);
    setExportFormat('image/jpeg');
    setQualityPct(DEFAULT_QUALITY_PCT);
    setSuffix(DEFAULT_SUFFIX);
    setAlertMessage('');
    setExportProgress({ active: false, done: 0, total: 0, finished: false });
  }, []);

  const addPhotoFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setAlertMessage('');

      const nonDemoCount = queueRef.current.filter((item) => !item.isDemo).length;
      const admission = validateBatchAdmission(nonDemoCount, files.length, MAX_BATCH_FILES);
      const batch = files.slice(0, admission.acceptedCount);
      const errors: string[] = [];

      if (admission.rejectedCount > 0) {
        errors.push(ui.errorBatchLimit);
      }

      const added: QueuePhoto[] = [];
      for (const file of batch) {
        const meta = validatePhotoFileMeta(file.name, file.type, file.size);
        if (!meta.ok) {
          if (meta.error === 'empty') errors.push(ui.errorPhotoEmpty);
          else if (meta.error === 'too_large') errors.push(ui.errorPhotoTooLarge);
          else errors.push(ui.errorPhotoType);
          continue;
        }
        try {
          const loaded = await loadImageFromFile(file);
          const photo: QueuePhoto = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name,
            width: loaded.img.naturalWidth || 1200,
            height: loaded.img.naturalHeight || 800,
            sizeBytes: file.size,
            image: loaded.img,
            thumbUrl: createThumbDataUrl(loaded.img),
            objectUrl: loaded.objectUrl,
            isDemo: false,
          };
          added.push(photo);
        } catch {
          errors.push(ui.errorPhotoDecode);
        }
      }

      if (added.length > 0) {
        setQueue((prev) => {
          const existingReal = prev.filter((item) => !item.isDemo);
          return [...existingReal, ...added].slice(0, MAX_BATCH_FILES);
        });
        setActiveId(added[0].id);
        setExportProgress({ active: false, done: 0, total: 0, finished: false });
      }

      if (errors.length > 0) {
        setAlertMessage(errors[0]);
      }
    },
    [
      ui.errorBatchLimit,
      ui.errorPhotoDecode,
      ui.errorPhotoEmpty,
      ui.errorPhotoTooLarge,
      ui.errorPhotoType,
    ],
  );

  const handleRemovePhoto = useCallback(
    (id: string) => {
      setQueue((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target?.objectUrl) URL.revokeObjectURL(target.objectUrl);
        const remaining = prev.filter((item) => item.id !== id);
        if (activeId === id) {
          setActiveId(remaining[0]?.id ?? '');
        }
        return remaining;
      });
    },
    [activeId],
  );

  const handleClearQueue = useCallback(() => {
    for (const item of queueRef.current) {
      if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
    }
    setQueue([]);
    setActiveId('');
    setExportProgress({ active: false, done: 0, total: 0, finished: false });
  }, []);

  const handleLogoUpload = useCallback(
    async (file: File | null) => {
      if (!file) return;
      setAlertMessage('');
      const meta = validateLogoFileMeta(file.name, file.type, file.size);
      if (!meta.ok) {
        if (meta.error === 'empty') setAlertMessage(ui.errorLogoEmpty);
        else if (meta.error === 'too_large') setAlertMessage(ui.errorLogoTooLarge);
        else setAlertMessage(ui.errorLogoType);
        return;
      }
      try {
        const loaded = await loadImageFromFile(file);
        setLogo((prev) => {
          if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
          return {
            name: file.name,
            width: loaded.img.naturalWidth || 400,
            height: loaded.img.naturalHeight || 160,
            sizeBytes: file.size,
            image: loaded.img,
            objectUrl: loaded.objectUrl,
          };
        });
        setSettings((prev) => ({ ...prev, mode: 'logo' }));
        setActivePreset(null);
      } catch {
        setAlertMessage(ui.errorLogoDecode);
      }
    },
    [ui.errorLogoDecode, ui.errorLogoEmpty, ui.errorLogoTooLarge, ui.errorLogoType],
  );

  const handleClearLogo = useCallback(() => {
    setLogo((prev) => {
      if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
      return null;
    });
  }, []);

  // Re-render live preview + compute exact full-resolution geometry metrics
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !activePhoto) return;

    const previewResult = renderWatermarkedCanvas(
      canvas,
      activePhoto,
      settings,
      logo,
      resolvedColorHex,
      resolvedBadgeHex,
      1400,
    );

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const nativeStamp = measureStamp(
      ctx,
      activePhoto.width,
      activePhoto.height,
      settings,
      logo,
    );

    if (!nativeStamp) {
      setMetrics({
        fontSizePx: computeProportionalFontSize(activePhoto.width, settings.textSizePct),
        stampWidth: 0,
        stampHeight: 0,
        marginPx: computeSafeMarginPx(activePhoto.width, activePhoto.height, settings.marginPct),
        centerX: 0,
        centerY: 0,
        bboxWidth: 0,
        bboxHeight: 0,
        tileCount: 0,
        tileCapped: false,
      });
      return;
    }

    if (settings.placement === 'tile') {
      const nativeGrid = computeTileGrid(
        activePhoto.width,
        activePhoto.height,
        nativeStamp.width,
        nativeStamp.height,
        settings.tileAngleDeg,
        settings.tileGapXPct,
        settings.tileGapYPct,
        settings.tileStagger,
      );
      setMetrics({
        fontSizePx: nativeStamp.fontSizePx,
        stampWidth: Math.round(nativeStamp.width),
        stampHeight: Math.round(nativeStamp.height),
        marginPx: 0,
        centerX: 0,
        centerY: 0,
        bboxWidth: Math.round(nativeStamp.width),
        bboxHeight: Math.round(nativeStamp.height),
        tileCount: nativeGrid.count,
        tileCapped: nativeGrid.capped || Boolean(previewResult.tileGrid?.capped),
      });
    } else {
      const nativePos = computeAnchorPosition(
        activePhoto.width,
        activePhoto.height,
        nativeStamp.width,
        nativeStamp.height,
        settings.anchor,
        settings.marginPct,
        settings.rotationDeg,
      );
      setMetrics({
        fontSizePx: nativeStamp.fontSizePx,
        stampWidth: Math.round(nativeStamp.width),
        stampHeight: Math.round(nativeStamp.height),
        marginPx: nativePos.marginPx,
        centerX: Math.round(nativePos.centerX),
        centerY: Math.round(nativePos.centerY),
        bboxWidth: Math.round(nativePos.bboxWidth),
        bboxHeight: Math.round(nativePos.bboxHeight),
        tileCount: 1,
        tileCapped: false,
      });
    }
  }, [activePhoto, settings, logo, resolvedColorHex, resolvedBadgeHex]);

  const activeOutputFilename = useMemo(() => {
    const baseName = activePhoto?.name ?? DEMO_FILENAME;
    return buildOutputFilename(baseName, suffix, exportFormat);
  }, [activePhoto?.name, suffix, exportFormat]);

  const canExport = useMemo(() => {
    if (queue.length === 0 || exportProgress.active) return false;
    if (settings.mode === 'logo') return Boolean(logo);
    return settings.text.trim().length > 0;
  }, [queue.length, exportProgress.active, settings.mode, settings.text, logo]);

  const handleDownloadCurrent = useCallback(async () => {
    if (!activePhoto) return;
    if (settings.mode === 'text' && !settings.text.trim()) {
      setAlertMessage(ui.errorEmptyText);
      return;
    }
    if (settings.mode === 'logo' && !logo) {
      setAlertMessage(ui.logoMissingNotice);
      return;
    }
    setAlertMessage('');
    try {
      const offscreen = document.createElement('canvas');
      renderWatermarkedCanvas(
        offscreen,
        activePhoto,
        settings,
        logo,
        resolvedColorHex,
        resolvedBadgeHex,
        null,
      );
      const blob = await canvasToBlob(offscreen, exportFormat, qualityPct);
      triggerBlobDownload(blob, activeOutputFilename);
    } catch {
      setAlertMessage(ui.errorExport);
    }
  }, [
    activePhoto,
    activeOutputFilename,
    exportFormat,
    logo,
    qualityPct,
    resolvedBadgeHex,
    resolvedColorHex,
    settings,
    ui.errorEmptyText,
    ui.errorExport,
    ui.logoMissingNotice,
  ]);

  const handleBatchExport = useCallback(async () => {
    if (queue.length === 0) return;
    if (settings.mode === 'text' && !settings.text.trim()) {
      setAlertMessage(ui.errorEmptyText);
      return;
    }
    if (settings.mode === 'logo' && !logo) {
      setAlertMessage(ui.logoMissingNotice);
      return;
    }

    setAlertMessage('');
    const rawNames = queue.map((item) => buildOutputFilename(item.name, suffix, exportFormat));
    const uniqueNames = dedupeFilenames(rawNames);
    const total = queue.length;
    setExportProgress({ active: true, done: 0, total, finished: false });

    const offscreen = document.createElement('canvas');
    for (let i = 0; i < total; i++) {
      const photo = queue[i];
      try {
        renderWatermarkedCanvas(
          offscreen,
          photo,
          settings,
          logo,
          resolvedColorHex,
          resolvedBadgeHex,
          null,
        );
        const blob = await canvasToBlob(offscreen, exportFormat, qualityPct);
        triggerBlobDownload(blob, uniqueNames[i]);
      } catch {
        setAlertMessage(ui.errorExport);
      }
      setExportProgress({ active: i + 1 < total, done: i + 1, total, finished: i + 1 === total });
      if (i + 1 < total) {
        await new Promise((r) => setTimeout(r, 160));
      }
    }
  }, [
    exportFormat,
    logo,
    qualityPct,
    queue,
    resolvedBadgeHex,
    resolvedColorHex,
    settings,
    suffix,
    ui.errorEmptyText,
    ui.errorExport,
    ui.logoMissingNotice,
  ]);

  const anchorLabels: Record<AnchorPoint, string> = {
    'top-left': ui.anchorTopLeft,
    'top-center': ui.anchorTopCenter,
    'top-right': ui.anchorTopRight,
    'middle-left': ui.anchorMiddleLeft,
    center: ui.anchorCenter,
    'middle-right': ui.anchorMiddleRight,
    'bottom-left': ui.anchorBottomLeft,
    'bottom-center': ui.anchorBottomCenter,
    'bottom-right': ui.anchorBottomRight,
  };

  const presetItems: { id: PresetId; label: string }[] = [
    { id: 'subtle-corner', label: ui.presetSubtleCorner },
    { id: 'bold-diagonal-tile', label: ui.presetDiagonalTile },
    { id: 'frosted-pill', label: ui.presetFrostedPill },
    { id: 'center-draft', label: ui.presetCenterDraft },
  ];

  const fontLabels: Record<FontFamilyId, string> = {
    sans: ui.fontSans,
    serif: ui.fontSerif,
    mono: ui.fontMono,
  };

  const backdropLabels: Record<TextBackdropStyle, string> = {
    none: ui.backdropNone,
    shadow: ui.backdropShadow,
    pill: ui.backdropPill,
  };

  const formatLabels: Record<ExportFormat, string> = {
    'image/jpeg': ui.formatJpeg,
    'image/webp': ui.formatWebp,
    'image/png': ui.formatPng,
  };

  const progressPct =
    exportProgress.total > 0 ? Math.round((exportProgress.done / exportProgress.total) * 100) : 0;

  return (
    <div className="stack">
      {alertMessage && (
        <div
          className="panel"
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            borderColor: 'var(--bad, #dc2626)',
          }}
        >
          <IconAlertTriangle size={18} aria-hidden />
          <span style={{ flex: 1, minWidth: 0 }}>{alertMessage}</span>
          <button
            type="button"
            className="btn"
            aria-label={ui.removePhotoAria}
            onClick={() => setAlertMessage('')}
            style={{ padding: '0.25rem 0.45rem' }}
          >
            <IconX size={15} aria-hidden />
          </button>
        </div>
      )}

      {/* Quick Presets */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconSparkles size={17} aria-hidden />
            {ui.presetsHeading}
          </strong>
          <button type="button" className="btn" onClick={handleResetAll}>
            <IconRefresh size={16} aria-hidden />
            {ui.resetAllButton}
          </button>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {presetItems.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={activePreset === preset.id ? 'btn primary' : 'btn'}
              aria-pressed={activePreset === preset.id}
              onClick={() => applyPreset(preset.id)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Studio */}
      <div className="split">
        {/* Controls Column */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Stamp Controls */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconTypography size={17} aria-hidden />
              {ui.watermarkHeading}
            </strong>

            <div className="pair">
              <button
                type="button"
                className={settings.mode === 'text' ? 'btn primary' : 'btn'}
                aria-pressed={settings.mode === 'text'}
                onClick={() => updateSetting('mode', 'text')}
              >
                <IconTypography size={16} aria-hidden />
                {ui.modeText}
              </button>
              <button
                type="button"
                className={settings.mode === 'logo' ? 'btn primary' : 'btn'}
                aria-pressed={settings.mode === 'logo'}
                onClick={() => updateSetting('mode', 'logo')}
              >
                <IconPhoto size={16} aria-hidden />
                {ui.modeLogo}
              </button>
            </div>

            {settings.mode === 'text' ? (
              <div className="stack">
                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span>{ui.textLabel}</span>
                  <input
                    type="text"
                    maxLength={MAX_TEXT_LENGTH}
                    value={settings.text}
                    placeholder={ui.textPlaceholder}
                    onChange={(e) => updateSetting('text', e.target.value)}
                  />
                </label>

                <div className="pair">
                  <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                    <span>{ui.fontFamilyLabel}</span>
                    <select
                      value={settings.fontFamily}
                      onChange={(e) =>
                        updateSetting('fontFamily', e.target.value as FontFamilyId)
                      }
                    >
                      {FONT_FAMILIES.map((ff) => (
                        <option key={ff} value={ff}>
                          {fontLabels[ff]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                    <span>{ui.fontStyleLabel}</span>
                    <div className="actions" style={{ gap: '0.35rem' }}>
                      <button
                        type="button"
                        className={settings.bold ? 'btn primary' : 'btn'}
                        aria-pressed={settings.bold}
                        onClick={() => updateSetting('bold', !settings.bold)}
                      >
                        {ui.boldLabel}
                      </button>
                      <button
                        type="button"
                        className={settings.italic ? 'btn primary' : 'btn'}
                        aria-pressed={settings.italic}
                        onClick={() => updateSetting('italic', !settings.italic)}
                      >
                        {ui.italicLabel}
                      </button>
                    </div>
                  </div>
                </div>

                <Range
                  label={ui.textSizeLabel}
                  value={settings.textSizePct}
                  min={MIN_TEXT_SIZE_PCT}
                  max={MAX_TEXT_SIZE_PCT}
                  step={0.5}
                  unit={ui.percentUnit}
                  onChange={(v) => updateSetting('textSizePct', v)}
                />

                <div className="pair">
                  <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                    <span>{ui.colorLabel}</span>
                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                      <input
                        type="color"
                        aria-label={ui.colorLabel}
                        value={resolvedColorHex}
                        onChange={(e) => {
                          setColorHexInput(e.target.value.toUpperCase());
                          updateSetting('colorHex', e.target.value.toUpperCase());
                        }}
                        style={{ width: '2.6rem', height: '2.4rem', padding: 0, cursor: 'pointer' }}
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={colorHexInput}
                        placeholder={ui.colorHexPlaceholder}
                        onChange={(e) => {
                          const v = e.target.value;
                          setColorHexInput(v);
                          if (isValidHexColor(v)) {
                            updateSetting('colorHex', normalizeHexColor(v));
                          }
                        }}
                        style={{ minWidth: 0, flex: 1 }}
                      />
                    </div>
                    {!colorHexValid && (
                      <small role="alert" className="meta">
                        {ui.hexInvalidError}
                      </small>
                    )}
                  </label>

                  <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                    <span>{ui.backdropStyleLabel}</span>
                    <select
                      value={settings.backdropStyle}
                      onChange={(e) =>
                        updateSetting('backdropStyle', e.target.value as TextBackdropStyle)
                      }
                    >
                      {TEXT_BACKDROP_STYLES.map((bs) => (
                        <option key={bs} value={bs}>
                          {backdropLabels[bs]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {settings.backdropStyle === 'pill' && (
                  <div className="pair">
                    <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                      <span>{ui.badgeColorLabel}</span>
                      <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                        <input
                          type="color"
                          aria-label={ui.badgeColorLabel}
                          value={resolvedBadgeHex}
                          onChange={(e) => {
                            setBadgeHexInput(e.target.value.toUpperCase());
                            updateSetting('badgeHex', e.target.value.toUpperCase());
                          }}
                          style={{ width: '2.6rem', height: '2.4rem', padding: 0, cursor: 'pointer' }}
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={badgeHexInput}
                          onChange={(e) => {
                            const v = e.target.value;
                            setBadgeHexInput(v);
                            if (isValidHexColor(v)) {
                              updateSetting('badgeHex', normalizeHexColor(v, DEFAULT_BADGE_HEX));
                            }
                          }}
                          style={{ minWidth: 0, flex: 1 }}
                        />
                      </div>
                      {!badgeHexValid && (
                        <small role="alert" className="meta">
                          {ui.hexInvalidError}
                        </small>
                      )}
                    </label>
                    <div style={{ minWidth: 0 }}>
                      <Range
                        label={ui.badgeOpacityLabel}
                        value={settings.badgeOpacityPct}
                        min={10}
                        max={100}
                        step={1}
                        unit={ui.percentUnit}
                        onChange={(v) => updateSetting('badgeOpacityPct', v)}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="stack">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span>{ui.logoUploadLabel}</span>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => logoInputRef.current?.click()}
                    >
                      <IconUpload size={16} aria-hidden />
                      {ui.logoChooseButton}
                    </button>
                    {logo && (
                      <button type="button" className="btn" onClick={handleClearLogo}>
                        <IconTrash size={16} aria-hidden />
                        {ui.logoClearButton}
                      </button>
                    )}
                  </div>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept={[...ACCEPTED_LOGO_MIMES, ...ACCEPTED_LOGO_EXTENSIONS].join(',')}
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      void handleLogoUpload(f);
                      e.target.value = '';
                    }}
                  />
                </div>
                <p className="meta">{ui.logoHint}</p>

                {logo ? (
                  <div
                    className="row"
                    style={{
                      padding: '0.6rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--line, #cbd5e1)',
                      gap: '0.75rem',
                    }}
                  >
                    <img
                      src={logo.objectUrl}
                      alt={logo.name}
                      style={{
                        width: '3.5rem',
                        height: '2.5rem',
                        objectFit: 'contain',
                        background:
                          'repeating-conic-gradient(rgba(148,163,184,0.22) 0% 25%, transparent 0% 50%) 50% / 12px 12px',
                        borderRadius: '0.35rem',
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          fontWeight: 600,
                        }}
                      >
                        {logo.name}
                      </div>
                      <div className="meta" dir="ltr">
                        {logo.width} × {logo.height} px · {formatByteSize(logo.sizeBytes)}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="meta" role="status">
                    {ui.logoMissingNotice}
                  </div>
                )}

                <Range
                  label={ui.logoScaleLabel}
                  value={settings.logoScalePct}
                  min={MIN_LOGO_SCALE_PCT}
                  max={MAX_LOGO_SCALE_PCT}
                  step={1}
                  unit={ui.percentUnit}
                  onChange={(v) => updateSetting('logoScalePct', v)}
                />
              </div>
            )}

            <Range
              label={ui.opacityLabel}
              value={settings.opacityPct}
              min={MIN_OPACITY_PCT}
              max={MAX_OPACITY_PCT}
              step={1}
              unit={ui.percentUnit}
              onChange={(v) => updateSetting('opacityPct', v)}
            />
          </div>

          {/* Placement Controls */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconLayoutGrid size={17} aria-hidden />
              {ui.placementHeading}
            </strong>

            <div className="pair">
              <button
                type="button"
                className={settings.placement === 'anchor' ? 'btn primary' : 'btn'}
                aria-pressed={settings.placement === 'anchor'}
                onClick={() => updateSetting('placement', 'anchor')}
              >
                {ui.placementAnchor}
              </button>
              <button
                type="button"
                className={settings.placement === 'tile' ? 'btn primary' : 'btn'}
                aria-pressed={settings.placement === 'tile'}
                onClick={() => updateSetting('placement', 'tile')}
              >
                {ui.placementTile}
              </button>
            </div>

            {settings.placement === 'anchor' ? (
              <div className="stack">
                <span>{ui.anchorGridLabel}</span>
                <div
                  role="group"
                  aria-label={ui.anchorGridLabel}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: '0.4rem',
                  }}
                >
                  {ANCHOR_POINTS.map((point) => {
                    const selected = settings.anchor === point;
                    return (
                      <button
                        key={point}
                        type="button"
                        className={selected ? 'btn primary' : 'btn'}
                        aria-pressed={selected}
                        aria-label={anchorLabels[point]}
                        onClick={() => updateSetting('anchor', point)}
                        style={{
                          padding: '0.55rem 0.35rem',
                          fontSize: '0.82rem',
                          justifyContent: 'center',
                          minWidth: 0,
                        }}
                      >
                        <span
                          aria-hidden
                          style={{
                            width: '0.5rem',
                            height: '0.5rem',
                            borderRadius: '999px',
                            background: 'currentColor',
                            display: 'inline-block',
                          }}
                        />
                        <span className="meta" style={{ color: 'inherit', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {anchorLabels[point]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <Range
                  label={ui.marginLabel}
                  value={settings.marginPct}
                  min={MIN_MARGIN_PCT}
                  max={MAX_MARGIN_PCT}
                  step={0.5}
                  unit={ui.percentUnit}
                  onChange={(v) => updateSetting('marginPct', v)}
                />

                <Range
                  label={ui.rotationLabel}
                  value={settings.rotationDeg}
                  min={MIN_ROTATION_DEG}
                  max={MAX_ROTATION_DEG}
                  step={1}
                  unit={ui.degUnit}
                  onChange={(v) => updateSetting('rotationDeg', v)}
                />
              </div>
            ) : (
              <div className="stack">
                <Range
                  label={ui.tileAngleLabel}
                  value={settings.tileAngleDeg}
                  min={MIN_TILE_ANGLE_DEG}
                  max={MAX_TILE_ANGLE_DEG}
                  step={1}
                  unit={ui.degUnit}
                  onChange={(v) => updateSetting('tileAngleDeg', v)}
                />
                <Range
                  label={ui.tileGapXLabel}
                  value={settings.tileGapXPct}
                  min={MIN_TILE_GAP_X_PCT}
                  max={MAX_TILE_GAP_X_PCT}
                  step={2}
                  unit={ui.percentUnit}
                  onChange={(v) => updateSetting('tileGapXPct', v)}
                />
                <Range
                  label={ui.tileGapYLabel}
                  value={settings.tileGapYPct}
                  min={MIN_TILE_GAP_Y_PCT}
                  max={MAX_TILE_GAP_Y_PCT}
                  step={2}
                  unit={ui.percentUnit}
                  onChange={(v) => updateSetting('tileGapYPct', v)}
                />
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={settings.tileStagger}
                    onChange={(e) => updateSetting('tileStagger', e.target.checked)}
                  />
                  <span>{ui.tileStaggerLabel}</span>
                </label>
                {metrics.tileCapped && (
                  <p className="meta" role="status">
                    {ui.tileCappedNote}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Export Controls */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={17} aria-hidden />
              {ui.exportHeading}
            </strong>

            <div className="pair">
              <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                <span>{ui.formatLabel}</span>
                <select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                >
                  {EXPORT_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {formatLabels[fmt]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                <span>{ui.suffixLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={MAX_SUFFIX_LENGTH}
                  value={suffix}
                  placeholder={ui.suffixPlaceholder}
                  onChange={(e) => setSuffix(e.target.value)}
                />
              </label>
            </div>

            {exportFormat !== 'image/png' && (
              <Range
                label={ui.qualityLabel}
                value={qualityPct}
                min={MIN_QUALITY_PCT}
                max={MAX_QUALITY_PCT}
                step={1}
                unit={ui.percentUnit}
                onChange={setQualityPct}
              />
            )}

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                disabled={!canExport}
                onClick={() => void handleDownloadCurrent()}
              >
                <IconDownload size={17} aria-hidden />
                {ui.downloadCurrentButton}
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={!canExport}
                onClick={() => void handleBatchExport()}
              >
                <IconDownload size={17} aria-hidden />
                {ui.batchExportButton} ({queue.length})
              </button>
            </div>

            {(exportProgress.active || exportProgress.finished) && (
              <div className="stack" style={{ gap: '0.35rem' }} aria-live="polite">
                <div className="row">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    {exportProgress.finished && <IconCheck size={16} aria-hidden />}
                    {exportProgress.finished ? ui.exportDoneStatus : ui.exportingStatus}
                  </span>
                  <strong dir="ltr">
                    {exportProgress.done} {ui.exportOfLabel} {exportProgress.total} ({progressPct}%)
                  </strong>
                </div>
                <progress
                  max={exportProgress.total || 1}
                  value={exportProgress.done}
                  style={{ width: '100%', height: '0.65rem' }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Live Preview + Batch Queue Column */}
        <div className="stack" style={{ minWidth: 0 }}>
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconEye size={17} aria-hidden />
                {ui.previewHeading}
              </strong>
              {activePhoto && (
                <span className="meta" dir="ltr">
                  {activePhoto.width} × {activePhoto.height} px
                </span>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files?.length) {
                  void addPhotoFiles(e.dataTransfer.files);
                }
              }}
              style={{
                borderRadius: '0.6rem',
                border: dragOver
                  ? '2px dashed var(--accent, #2563eb)'
                  : '1px solid var(--line, #cbd5e1)',
                overflow: 'hidden',
                background: '#0f172a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '220px',
              }}
            >
              {activePhoto ? (
                <canvas
                  ref={previewCanvasRef}
                  aria-label={ui.previewCanvasAria}
                  style={{
                    width: '100%',
                    maxWidth: '100%',
                    height: 'auto',
                    display: 'block',
                  }}
                />
              ) : (
                <div className="stack" style={{ alignItems: 'center', padding: '2rem', color: '#e2e8f0' }}>
                  <IconPhotoUp size={32} aria-hidden />
                  <span>{ui.dropPhotosPrompt}</span>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {ui.addPhotosButton}
                    </button>
                    <button type="button" className="btn" onClick={loadDemoPhoto}>
                      {ui.restoreDemoButton}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Batch Queue Strip */}
            <div className="stack" style={{ gap: '0.6rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>
                  {ui.queueHeading}{' '}
                  <span className="meta" dir="ltr">
                    ({queue.length}/{MAX_BATCH_FILES} {ui.queueCountLabel})
                  </span>
                </strong>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <IconPhotoUp size={16} aria-hidden />
                    {ui.addPhotosButton}
                  </button>
                  <button type="button" className="btn" onClick={loadDemoPhoto}>
                    {ui.restoreDemoButton}
                  </button>
                  {queue.length > 0 && (
                    <button type="button" className="btn" onClick={handleClearQueue}>
                      <IconTrash size={16} aria-hidden />
                      {ui.clearQueueButton}
                    </button>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={[...ACCEPTED_PHOTO_MIMES, ...ACCEPTED_PHOTO_EXTENSIONS].join(',')}
                  hidden
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      void addPhotoFiles(e.target.files);
                    }
                    e.target.value = '';
                  }}
                />
              </div>

              <p className="meta">{ui.queueLimitHint}</p>

              {queue.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
                    gap: '0.5rem',
                    maxHeight: '220px',
                    overflowY: 'auto',
                    padding: '0.2rem',
                  }}
                >
                  {queue.map((photo) => {
                    const selected = activePhoto?.id === photo.id;
                    return (
                      <div
                        key={photo.id}
                        style={{
                          position: 'relative',
                          borderRadius: '0.5rem',
                          border: selected
                            ? '2px solid var(--accent, #2563eb)'
                            : '1px solid var(--line, #cbd5e1)',
                          overflow: 'hidden',
                          minWidth: 0,
                        }}
                      >
                        <button
                          type="button"
                          aria-pressed={selected}
                          aria-label={`${ui.selectPhotoAria}: ${photo.name}`}
                          onClick={() => setActiveId(photo.id)}
                          style={{
                            width: '100%',
                            padding: 0,
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            display: 'block',
                            textAlign: 'start',
                          }}
                        >
                          <img
                            src={photo.thumbUrl}
                            alt={photo.name}
                            style={{
                              width: '100%',
                              height: '72px',
                              objectFit: 'cover',
                              display: 'block',
                            }}
                          />
                          <div style={{ padding: '0.28rem 0.4rem' }}>
                            <div
                              style={{
                                fontSize: '0.72rem',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {photo.isDemo ? `${ui.demoBadge} · ` : ''}
                              {photo.name}
                            </div>
                            <div className="meta" dir="ltr" style={{ fontSize: '0.68rem' }}>
                              {photo.width}×{photo.height}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`${ui.removePhotoAria}: ${photo.name}`}
                          onClick={() => handleRemovePhoto(photo.id)}
                          style={{
                            position: 'absolute',
                            top: '0.2rem',
                            insetInlineEnd: '0.2rem',
                            width: '1.45rem',
                            height: '1.45rem',
                            borderRadius: '999px',
                            border: 'none',
                            background: 'rgba(15, 23, 42, 0.78)',
                            color: '#fff',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: 0,
                          }}
                        >
                          <IconX size={12} aria-hidden />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Summary Stats */}
          {activePhoto && (
            <div className="pair">
              <div className="stat">
                <span>{ui.statResolution}</span>
                <strong dir="ltr">
                  {activePhoto.width} × {activePhoto.height}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statStampSize}</span>
                <strong dir="ltr">
                  {settings.mode === 'text'
                    ? `${metrics.fontSizePx}${ui.pxUnit}`
                    : `${metrics.stampWidth} × ${metrics.stampHeight}${ui.pxUnit}`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statPlacement}</span>
                <strong>
                  {settings.placement === 'tile'
                    ? `${ui.statModeTile} (${metrics.tileCount} ${ui.statTilesSuffix})`
                    : `${ui.statModeAnchor} · ${ui.statMarginPrefix} ${metrics.marginPx}${ui.pxUnit}`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statOutputName}</span>
                <code
                  className="output"
                  dir="ltr"
                  style={{
                    fontSize: '0.78rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    display: 'block',
                  }}
                >
                  {activeOutputFilename}
                </code>
              </div>
            </div>
          )}

          {/* Active Geometry Table */}
          {activePhoto && (
            <div className="panel stack">
              <strong>{ui.detailsHeading}</strong>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colMetric}</th>
                      <th>{ui.colValue}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{ui.rowOriginalFile}</td>
                      <td dir="ltr">
                        {activePhoto.name}
                        {activePhoto.sizeBytes > 0
                          ? ` (${formatByteSize(activePhoto.sizeBytes)})`
                          : ''}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowFontScale}</td>
                      <td dir="ltr">
                        {settings.mode === 'text'
                          ? `${metrics.fontSizePx}${ui.pxUnit} (${settings.textSizePct}%)`
                          : `${metrics.stampWidth} × ${metrics.stampHeight}${ui.pxUnit} (${settings.logoScalePct}%)`}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowCoordinates}</td>
                      <td dir="ltr">
                        {settings.placement === 'tile'
                          ? `${metrics.tileCount} ${ui.statTilesSuffix} (${settings.tileAngleDeg}${ui.degUnit})`
                          : `(${metrics.centerX}, ${metrics.centerY}) · ${anchorLabels[settings.anchor]}`}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowBoundingBox}</td>
                      <td dir="ltr">
                        {metrics.bboxWidth} × {metrics.bboxHeight}
                        {ui.pxUnit}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowSafeMargin}</td>
                      <td dir="ltr">
                        {settings.placement === 'tile'
                          ? `${settings.tileGapXPct}% / ${settings.tileGapYPct}%`
                          : `${metrics.marginPx}${ui.pxUnit} (${settings.marginPct}%)`}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowExportFormat}</td>
                      <td dir="ltr">
                        {exportFormat} · {suffix || '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="meta" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconInfoCircle size={15} aria-hidden />
                {ui.localPrivacyNote}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
